import { useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation } from "convex/react";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { FadeIn, FadeInDown, useReducedMotion } from "react-native-reanimated";
import { useUniwind } from "uniwind";

import { Icon } from "@/components/icons";
import { ChangePasswordSheet } from "@/components/profile/change-password-sheet";
import { EditProfileSheet } from "@/components/profile/edit-profile-sheet";
import { Group, IconTile, SettingRow, TINT } from "@/components/settings-list";
import type { SheetRef } from "@/components/sheet";
import { Skeleton, SkeletonLine } from "@/components/states";
import { Screen, ScreenScroll, Segmented, Subtle, Tappable } from "@/components/ui";
import { UserAvatar } from "@/components/user-avatar";
import { APPEARANCES, setAppearance, type Appearance } from "@/lib/appearance";
import { friendlyError } from "@/lib/errors";
import { currentPushToken } from "@/lib/push-token";
import { useThemeColors } from "@/lib/theme";
import { useCachedQuery } from "@/lib/use-cached-query";
import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { showAlert } from "@/lib/alert";

const AVATAR = 88;

/** How long sign-out waits for the push token to be forgotten before going ahead. */
const UNREGISTER_TIMEOUT_MS = 3000;

export default function ProfileScreen() {
  const colors = useThemeColors();
  const reduced = useReducedMotion();
  const { theme, hasAdaptiveThemes } = useUniwind();
  const appearance: Appearance = hasAdaptiveThemes ? "system" : theme === "dark" ? "dark" : "light";

  const me = useCachedQuery(api.users.me, {});
  const { signOut } = useAuthActions();
  const generateUploadUrl = useMutation(api.files.generateUploadUrl);
  const setAvatar = useMutation(api.users.setAvatar);
  const unregister = useMutation(api.push.unregister);

  const editSheet = useRef<SheetRef>(null);
  const passwordSheet = useRef<SheetRef>(null);
  const [uploading, setUploading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const enter = (index: number) =>
    reduced ? FadeIn.duration(200) : FadeInDown.delay(60 + index * 70).duration(420);

  const changeAvatar = async () => {
    if (uploading) return;
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      const asset = picked.canceled ? undefined : picked.assets[0];
      if (!asset) return;

      setUploading(true);
      const url = await generateUploadUrl();
      const blob = await (await fetch(asset.uri)).blob();
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": asset.mimeType ?? "image/jpeg" },
        body: blob,
      });
      if (!response.ok) throw new Error(`Upload failed with ${response.status}`);
      const { storageId } = (await response.json()) as { storageId: Id<"_storage"> };
      await setAvatar({ storageId });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (caught) {
      showAlert("Photo not updated", friendlyError(caught, "Couldn't upload your photo. Please try again."));
    } finally {
      setUploading(false);
    }
  };

  const doSignOut = async () => {
    setSigningOut(true);
    try {
      // Forget this device first, so its pushes stop — but never let that
      // hold up the sign-out itself.
      const token = await currentPushToken();
      if (token) {
        await Promise.race([
          unregister({ token }).catch(() => undefined),
          new Promise((resolve) => setTimeout(resolve, UNREGISTER_TIMEOUT_MS)),
        ]);
      }
      await signOut();
    } catch (caught) {
      showAlert("Couldn't sign out", friendlyError(caught, "Please try again."));
    } finally {
      // The root guard swaps this screen out on success, so this may be a
      // no-op on an unmounted component.
      setSigningOut(false);
    }
  };

  const confirmSignOut = () =>
    showAlert("Sign out?", "You'll need your email and password to sign back in.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void doSignOut() },
    ]);

  return (
    <Screen>
      <ScreenScroll contentClassName="gap-5 px-4">
        {/* ------------------------------------------------------ header */}
        <Animated.View entering={enter(0)} className="overflow-hidden rounded-[28px] border border-border bg-card">
          <LinearGradient
            pointerEvents="none"
            colors={[`${colors.primary}2e`, `${colors.primary}0a`, `${colors.card}00`]}
            locations={[0, 0.55, 1]}
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          />
          {me ? (
            <View className="items-center gap-3 px-5 pb-6 pt-7">
              <Tappable
                onPress={() => void changeAvatar()}
                disabled={uploading}
                accessibilityRole="button"
                accessibilityLabel="Change your photo"
              >
                <View className="rounded-full bg-card p-1">
                  <UserAvatar name={me.name} url={me.avatarUrl} size={AVATAR} />
                  {uploading ? (
                    <View
                      style={{ borderRadius: AVATAR / 2, backgroundColor: `${colors.background}99` }}
                      className="absolute inset-1 items-center justify-center"
                    >
                      <ActivityIndicator color={colors.primary} />
                    </View>
                  ) : null}
                </View>
                <View className="absolute bottom-0 right-0 size-8 items-center justify-center rounded-full border-2 border-card bg-primary">
                  <Icon name="camera" size={15} color={colors.primaryForeground} />
                </View>
              </Tappable>

              <View className="items-center gap-1">
                <Text numberOfLines={2} className="text-center text-[22px] font-bold tracking-tight text-foreground">
                  {me.name}
                </Text>
                <Tappable onPress={() => editSheet.current?.present()} accessibilityRole="button" hitSlop={8}>
                  <Text
                    className={`text-[13.5px] font-semibold ${me.username ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {me.username ? `@${me.username}` : "Add a username"}
                  </Text>
                </Tappable>
                {me.email ? (
                  <Subtle numberOfLines={1} className="text-center">
                    {me.email}
                  </Subtle>
                ) : null}
              </View>
            </View>
          ) : (
            <ProfileHeaderSkeleton />
          )}
        </Animated.View>

        {/* ----------------------------------------------------- account */}
        <Animated.View entering={enter(1)}>
          <Group title="Account">
            <SettingRow
              icon="profile"
              tint={TINT.orange}
              title="Name & username"
              subtitle={me ? (me.username ? `${me.name} · @${me.username}` : me.name) : "Loading…"}
              onPress={me ? () => editSheet.current?.present() : undefined}
            />
            <SettingRow
              icon="key"
              tint={TINT.blue}
              title="Change password"
              subtitle="Signs out your other devices"
              onPress={() => passwordSheet.current?.present()}
              last
            />
          </Group>
        </Animated.View>

        {/* -------------------------------------------------- appearance */}
        <Animated.View entering={enter(2)}>
          <Group title="Appearance">
            <View className="gap-3 px-4 py-3.5">
              <View className="flex-row items-center gap-3">
                <IconTile icon={theme === "dark" ? "moon" : "sun"} tint={TINT.violet} />
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text className="text-[14.5px] font-semibold text-foreground">Theme</Text>
                  <Subtle numberOfLines={1} className="text-[12px]">
                    Light, dark, or follow the phone
                  </Subtle>
                </View>
              </View>
              <Segmented options={APPEARANCES} value={appearance} onChange={(next) => void setAppearance(next)} />
            </View>
          </Group>
        </Animated.View>

        {/* ------------------------------------------------------- about */}
        <Animated.View entering={enter(3)}>
          <Group title="About">
            <SettingRow
              icon="heart"
              tint={TINT.rose}
              title={`Kharcha${Constants.expoConfig?.version ? ` v${Constants.expoConfig.version}` : ""}`}
              subtitle="Made for hisab between friends"
              last
            />
          </Group>
        </Animated.View>

        {/* ---------------------------------------------------- sign out */}
        <Animated.View entering={enter(4)}>
          <Tappable
            disabled={signingOut}
            onPress={confirmSignOut}
            style={{ backgroundColor: `${colors.destructive}14` }}
            className="h-[52px] flex-row items-center justify-center gap-2 rounded-3xl"
            accessibilityRole="button"
          >
            {signingOut ? (
              <ActivityIndicator color={colors.destructive} />
            ) : (
              <Icon name="logout" size={18} color={colors.destructive} />
            )}
            <Text style={{ color: colors.destructive }} className="text-[14.5px] font-semibold">
              {signingOut ? "Signing out…" : "Sign out"}
            </Text>
          </Tappable>
        </Animated.View>
      </ScreenScroll>

      {/* Outside the scroller, so they outlive anything inside it. */}
      <EditProfileSheet ref={editSheet} me={me} />
      <ChangePasswordSheet ref={passwordSheet} />
    </Screen>
  );
}

function ProfileHeaderSkeleton() {
  return (
    <View className="items-center gap-3 px-5 pb-6 pt-7">
      <Skeleton height={AVATAR + 8} radius={999} className="w-24" />
      <View className="w-full items-center gap-2">
        <SkeletonLine w="w-40" h={18} />
        <SkeletonLine w="w-24" />
        <SkeletonLine w="w-48" />
      </View>
    </View>
  );
}
