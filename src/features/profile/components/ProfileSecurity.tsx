// src/features/profile/components/ProfileSecurity.tsx
"use client";

import { FormEvent, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { Shield, Lock, Mail, Send, Check, AlertCircle } from "lucide-react";
import { sendEmailVerification, changePassword } from "@/features/auth/api";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import TwoFactorSetup from "./TwoFactorSetup";
import { useOnlineStatus } from "@/hooks/useOffline";

type Props = {
    email: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    onTwoFactorStatusChange?: () => void;
};

export default function ProfileSecurity({ email, emailVerified, twoFactorEnabled, onTwoFactorStatusChange }: Props) {
    const isOnline = useOnlineStatus();
    // Email verification state
    const [emailVerificationMsg, setEmailVerificationMsg] = useState<string | null>(null);
    const [emailVerificationErr, setEmailVerificationErr] = useState<string | null>(null);
    const [sendingVerification, startSendingVerification] = useTransition();

    // Password change state
    const [currentPwd, setCurrentPwd] = useState("");
    const [newPwd, setNewPwd] = useState("");
    const [newPwd2, setNewPwd2] = useState("");
    const [pwdMsg, setPwdMsg] = useState<string | null>(null);
    const [pwdErr, setPwdErr] = useState<string | null>(null);
    const [changingPwd, startChangingPwd] = useTransition();

    function onRequestEmailVerification() {
        setEmailVerificationMsg(null);
        setEmailVerificationErr(null);

        if (!email) {
            setEmailVerificationErr("Nenhum e-mail cadastrado para verificar.");
            return;
        }

        startSendingVerification(async () => {
            try {
                await sendEmailVerification();
                setEmailVerificationMsg("Enviamos um link de verificação para o seu e-mail.");
            } catch {
                setEmailVerificationErr("Não foi possível enviar o e-mail de verificação.");
            }
        });
    }

    async function onChangePassword(event: FormEvent) {
        event.preventDefault();
        setPwdMsg(null);
        setPwdErr(null);

        if (!currentPwd || !newPwd) {
            setPwdErr("Preencha a senha atual e a nova senha.");
            return;
        }

        // Use the same validation as the password meter
        const { validatePassword } = await import("@/components/PasswordStrengthMeter");
        const { isValid } = validatePassword(newPwd);
        if (!isValid) {
            setPwdErr("A senha precisa ter: 6+ caracteres, maiúscula, minúscula e número.");
            return;
        }

        if (newPwd !== newPwd2) {
            setPwdErr("As senhas novas não conferem.");
            return;
        }

        startChangingPwd(async () => {
            try {
                await changePassword({
                    currentPassword: currentPwd,
                    newPassword: newPwd,
                });
                setPwdMsg("Senha alterada com sucesso!");
                setCurrentPwd("");
                setNewPwd("");
                setNewPwd2("");
            } catch {
                setPwdErr("Não foi possível alterar a senha. Verifique a senha atual.");
            }
        });
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 lg:space-y-6"
        >
            {/* Email Verification Card */}
            <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
                <header className="flex items-start justify-between gap-3 border-b border-border-subtle/60 px-4 py-3 lg:gap-4 lg:px-5 lg:py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Mail className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-foreground">Verificação de e-mail</p>
                            <p className="text-xs text-muted-foreground">Aumente a segurança da sua conta</p>
                        </div>
                    </div>
                    <div className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold ${emailVerified
                        ? "bg-emerald-500/10 text-emerald-600"
                        : "bg-amber-500/10 text-amber-600"
                        }`}>
                        <div className={`h-1.5 w-1.5 rounded-full ${emailVerified ? "bg-emerald-500" : "bg-amber-500"}`} />
                        {emailVerified ? "Verificado" : "Pendente"}
                    </div>
                </header>

                <div className="space-y-3 p-4 lg:space-y-4 lg:p-5">
                    <div className="flex items-center gap-2 rounded-lg bg-surface-muted/30 px-3 py-2.5 text-xs">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">E-mail:</span>
                        <span className="font-medium text-foreground">{email}</span>
                    </div>

                    {emailVerificationMsg && (
                        <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-600">
                            <Check className="h-4 w-4" />
                            {emailVerificationMsg}
                        </div>
                    )}
                    {emailVerificationErr && (
                        <div className="flex items-center gap-2 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">
                            <AlertCircle className="h-4 w-4" />
                            {emailVerificationErr}
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={onRequestEmailVerification}
                        disabled={sendingVerification || emailVerified || !isOnline}
                        className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-xs font-medium text-foreground shadow-sm transition hover:bg-surface-muted disabled:opacity-50"
                    >
                        <Send className="h-4 w-4" />
                        {!isOnline ? "Offline" : emailVerified ? "E-mail já verificado" : sendingVerification ? "Enviando..." : "Enviar link de verificação"}
                    </button>
                </div>
            </div>

            {/* Password Card */}
            <form onSubmit={onChangePassword} className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
                <header className="flex items-start gap-3 border-b border-border-subtle/60 px-4 py-3 lg:gap-4 lg:px-5 lg:py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Shield className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-foreground">Alterar senha</p>
                            <p className="text-xs text-muted-foreground">Troque sua senha periodicamente</p>
                        </div>
                    </div>
                </header>

                <div className="space-y-4 p-4 lg:space-y-5 lg:p-5">
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground" htmlFor="currentPwd">
                                Senha atual
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    id="currentPwd"
                                    type="password"
                                    value={currentPwd}
                                    onChange={(e) => setCurrentPwd(e.target.value)}
                                    className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-10 pr-4 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground" htmlFor="newPwd">
                                Nova senha
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    id="newPwd"
                                    type="password"
                                    value={newPwd}
                                    onChange={(e) => setNewPwd(e.target.value)}
                                    className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-10 pr-4 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>
                            <PasswordStrengthMeter password={newPwd} showRequirements />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground" htmlFor="newPwd2">
                                Confirmar nova
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    id="newPwd2"
                                    type="password"
                                    value={newPwd2}
                                    onChange={(e) => setNewPwd2(e.target.value)}
                                    className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 pl-10 pr-4 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-4 border-t border-border-subtle/60">
                        <div className="flex flex-col gap-1 text-xs">
                            {pwdMsg && (
                                <span className="flex items-center gap-1.5 text-emerald-600">
                                    <Check className="h-3.5 w-3.5" />
                                    {pwdMsg}
                                </span>
                            )}
                            {pwdErr && (
                                <span className="flex items-center gap-1.5 text-danger">
                                    <AlertCircle className="h-3.5 w-3.5" />
                                    {pwdErr}
                                </span>
                            )}
                        </div>
                        <button
                            type="submit"
                            disabled={changingPwd || !isOnline}
                            className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
                        >
                            <Lock className="h-4 w-4" />
                            {!isOnline ? "Offline" : changingPwd ? "Alterando..." : "Alterar senha"}
                        </button>
                    </div>
                </div>
            </form>

            {/* Two-Factor Authentication Card */}
            <TwoFactorSetup isEnabled={twoFactorEnabled} onStatusChange={onTwoFactorStatusChange} />

        </motion.div>
    );
}
