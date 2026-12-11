// src/features/profile/components/ProfileNew.tsx
"use client";

import { useState } from "react";
import ProfileHero from "./ProfileHero";
import ProfileTabsController from "./ProfileTabsController";
import ProfileInfo from "./ProfileInfo";
import ProfileSecurity from "./ProfileSecurity";
import ProfilePreferences from "./ProfilePreferences";
import SessionManager from "./SessionManager";
import { useMe } from "@/features/auth/useMe";

type Props = {
    name: string;
    email: string;
    image?: string | null;
    role: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
};

export default function ProfileNew({
    name: initialName,
    email: initialEmail,
    image: initialImage,
    role,
    emailVerified,
    twoFactorEnabled: initialTwoFactorEnabled,
}: Props) {
    const { me } = useMe();

    // Usa dados do hook useMe se disponíveis, senão usa os valores iniciais do SSR
    const name = me?.name ?? initialName;
    const email = me?.email ?? initialEmail;

    const [imageOverride, setImageOverride] = useState<string | null>(null);
    const currentImage = imageOverride ?? me?.image ?? initialImage ?? "";
    // 🔧 FIX: Track 2FA status locally for immediate UI update
    const [twoFactorEnabled, setTwoFactorEnabled] = useState(initialTwoFactorEnabled);

    // 🔧 FIX: Simple callback to toggle 2FA state after activation/deactivation
    const handleTwoFactorStatusChange = () => {
        setTwoFactorEnabled(prev => !prev);
    };

    return (
        <div className="space-y-6">
            <ProfileHero
                name={name}
                email={email}
                image={currentImage}
                role={role}
            />

            <ProfileTabsController
                profileContent={
                    <ProfileInfo
                        initialName={name}
                        initialImage={currentImage}
                        onImageChange={setImageOverride}
                    />
                }
                securityContent={
                    <ProfileSecurity
                        email={email}
                        emailVerified={emailVerified}
                        twoFactorEnabled={twoFactorEnabled}
                        onTwoFactorStatusChange={handleTwoFactorStatusChange}
                    />
                }
                preferencesContent={
                    <ProfilePreferences />
                }
                sessionsContent={
                    <SessionManager />
                }
            />
        </div>
    );
}

