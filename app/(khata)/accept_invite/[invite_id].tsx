import { ToastAndroid } from 'react-native'
import React, { useEffect, useState } from 'react'
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import type { Tables } from '@/database.types';
import { ThemedView } from '@/components/ThemedView';
import { ThemedText } from '@/components/ThemedText';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/store/store';
import Button from '@/components/Button';
import { addKhata } from '@/features/khata/khataSlice';

type Invite = Pick<Tables<'invites'>, 'id' | 'invited_to_id' | 'khata_id' | 'status'> & {
    khata: Pick<Tables<'khata'>, 'name'> | null;
};

const AcceptInvite = () => {
    const { invite_id } = useLocalSearchParams<{ invite_id?: string }>();
    const authUser = useSelector((state: RootState) => state.user.user);
    const [inviteDetails, setInviteDetails] = useState<Invite | null>(null);
    const [loading, setLoading] = useState(false);
    const dispatch = useDispatch<AppDispatch>();
    useEffect(() => {
        if (!invite_id) return;

        const getInviteDetails = async () => {
            const { data, error } = await supabase
                .from('invites')
                .select('id, invited_to_id, khata_id, status, khata(name)')
                .eq('id', invite_id)
                .single();

            if (error) {
                ToastAndroid.show(error.message, ToastAndroid.SHORT);
                return;
            }

            setInviteDetails(data);
        };

        getInviteDetails();
    }, [invite_id]);

    const handleAcceptInvite = async () => {
        if (!inviteDetails?.invited_to_id || !inviteDetails.khata_id || !authUser) return;
        const { khata_id: khataId } = inviteDetails;

        setLoading(true);

        // 1. Update invite status to "accepted"
        const { error: updateError } = await supabase
            .from('invites')
            .update({ status: 'accepted' })
            .eq('id', inviteDetails.id);

        if (updateError) {
            ToastAndroid.show(updateError.message, ToastAndroid.SHORT);
            setLoading(false);
            return;
        }

        // 2. Insert into members table
        const { error: insertError } = await supabase
            .from('members')
            .insert({
                user_id: inviteDetails.invited_to_id,
                khata_id: khataId,
                role: 'user'
            });

        if (insertError) {
            ToastAndroid.show(insertError.message, ToastAndroid.SHORT);
            setLoading(false);
            return;
        }
        //3. save khata in khata store
        const findKhataById = async () => {
            const { data, error } = await supabase
                .from('khata')
                .select('*, users(full_name, avatar)')
                .eq('id', khataId)
                .single();
            if (error) {
                ToastAndroid.show(error.message, ToastAndroid.SHORT);
            } else {
                dispatch(addKhata(data));
            }
        }
        findKhataById();
        ToastAndroid.show('Invite accepted!', ToastAndroid.SHORT);
        setInviteDetails({ ...inviteDetails, status: 'accepted' });
        setLoading(false);
    };

    if (!inviteDetails?.khata) return null;

    return (
        <ThemedView style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
            <ThemedText style={{ fontSize: 20, fontWeight: 'bold', marginBottom: 20 }}>
                Hey {authUser?.full_name}, you have been invited to join &quot;{inviteDetails.khata.name}&quot;
            </ThemedText>

            {inviteDetails.status === 'pending' ? (
                <Button
                    title={loading ? 'Accepting...' : 'Accept Invitation'}
                    onPress={handleAcceptInvite}
                />
            ) : (
                <ThemedText style={{ marginTop: 20, color: 'green' }}>
                    ✅ You have already accepted this invite.
                </ThemedText>
            )}
        </ThemedView>
    );
};

export default AcceptInvite;
