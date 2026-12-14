import { Text, View } from "react-native";
import { Image } from "expo-image";

/**
 * A person's photo, or their initials on a tinted disc when there is none.
 * The tint is picked from the name, so a person keeps one colour everywhere.
 */

const TINTS = ["#fe8e00", "#14b8a6", "#3b9fd1", "#a55eea", "#ff6b6b", "#22c55e", "#eab308", "#ec4899"];

function tintFor(name: string): string {
  let hash = 0;
  for (let index = 0; index < name.length; index++) hash = (hash * 31 + name.charCodeAt(index)) | 0;
  return TINTS[Math.abs(hash) % TINTS.length];
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

export function UserAvatar({
  name,
  url,
  size = 40,
  ring = false,
}: {
  name: string;
  url?: string | null;
  size?: number;
  /** A card-coloured ring, for avatars overlapping in a stack. */
  ring?: boolean;
}) {
  const shape = {
    width: size,
    height: size,
    borderRadius: size / 2,
    ...(ring ? { borderWidth: 2 } : null),
  };

  if (url) {
    return (
      <Image
        source={{ uri: url }}
        style={shape}
        className={ring ? "border-card" : undefined}
        contentFit="cover"
        transition={200}
        accessibilityLabel={name}
      />
    );
  }

  const tint = tintFor(name);
  return (
    <View
      style={[shape, { backgroundColor: `${tint}26` }]}
      className={`items-center justify-center ${ring ? "border-card" : ""}`}
      accessibilityLabel={name}
    >
      <Text style={{ fontSize: size * 0.36, color: tint }} className="font-bold">
        {initials(name)}
      </Text>
    </View>
  );
}

/** Up to `max` overlapping avatars and a "+3" for the rest. */
export function AvatarStack({
  people,
  total,
  size = 26,
  max = 4,
}: {
  people: { _id: string; name: string; avatarUrl: string | null }[];
  /** The full count, when `people` is only the first few. */
  total?: number;
  size?: number;
  max?: number;
}) {
  const shown = people.slice(0, max);
  const rest = (total ?? people.length) - shown.length;
  return (
    <View className="flex-row items-center">
      {shown.map((person, index) => (
        <View key={person._id} style={{ marginLeft: index === 0 ? 0 : -size * 0.3 }}>
          <UserAvatar name={person.name} url={person.avatarUrl} size={size} ring />
        </View>
      ))}
      {rest > 0 ? (
        <View
          style={{ width: size, height: size, borderRadius: size / 2, marginLeft: -size * 0.3, borderWidth: 2 }}
          className="items-center justify-center border-card bg-muted"
        >
          <Text style={{ fontSize: size * 0.36 }} className="font-semibold text-muted-foreground">
            +{rest}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
