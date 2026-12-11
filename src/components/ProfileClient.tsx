// src/components/ProfileClient.tsx
"use client";

import { FormEvent, useState, useTransition } from "react";
import Image from "next/image";
import { useMe } from "@/features/auth/useMe";
import {
  sendEmailVerification,
  updateMe,
  changePassword,
} from "@/features/auth/api";
import { isUploadThingFileUrl, UploadDropzone } from "@/lib/uploadthing";
import {
  User,
  Mail,
  Shield,
  Lock,
  Check,
  AlertCircle,
  Send,
  Save,
  Link as LinkIcon,
  Upload,
  Trash2,
  Bell
} from "lucide-react";
import { NotificationToggle } from "@/components/NotificationToggle";

type Props = {
  initialName: string;
  initialEmail: string;
  initialImage?: string;
};

export default function ProfileClient({
  initialName,
  initialEmail,
  initialImage = "",
}: Props) {
  const { me, refresh } = useMe();

  const [name, setName] = useState(initialName);
  const [image, setImage] = useState(initialImage);
  const [saving, startSaving] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [imageTab, setImageTab] = useState<"upload" | "link">("upload");

  const [emailVerified, setEmailVerified] = useState<boolean | null>(null);
  const [emailVerificationMsg, setEmailVerificationMsg] = useState<string | null>(null);
  const [emailVerificationErr, setEmailVerificationErr] = useState<string | null>(null);
  const [sendingVerification, startSendingVerification] = useTransition();

  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [newPwd2, setNewPwd2] = useState("");
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [changingPwd, startChangingPwd] = useTransition();

  const [prevMe, setPrevMe] = useState(me);
  if (me && me !== prevMe) {
    setPrevMe(me);
    setName(me.name ?? initialName);
    const currentImg = me.image ?? initialImage;
    setImage(currentImg);
    setEmailVerified(Boolean(me.emailVerified));

    if (currentImg && !isUploadThingFileUrl(currentImg)) {
      setImageTab("link");
    } else {
      setImageTab("upload");
    }
  }

  function onRequestEmailVerification() {
    setEmailVerificationMsg(null);
    setEmailVerificationErr(null);

    if (!initialEmail && !me?.email) {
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

  function onSaveProfile(event: FormEvent) {
    event.preventDefault();
    setMsg(null);
    setErr(null);

    startSaving(async () => {
      try {
        const imageToSave = image.trim() ? image.trim() : null;
        await updateMe({ name, image: imageToSave });
        await refresh(); // Atualiza o cache do SWR para refletir a foto em todas as telas
        setMsg("Perfil atualizado com sucesso.");
      } catch {
        setErr("Não foi possível atualizar o perfil.");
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
    if (newPwd.length < 6) {
      setPwdErr("A nova senha precisa ter pelo menos 6 caracteres.");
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
        setPwdErr("Não foi possível alterar a senha.");
      }
    });
  }

  const effectiveEmail = me?.email ?? initialEmail;
  const verified = emailVerified !== null ? emailVerified : Boolean(me?.emailVerified);

  return (
    <section className="mx-auto flex max-w-3xl flex-col gap-6">
      {/* Profile Card */}
      <form onSubmit={onSaveProfile} className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
        {/* Header */}
        <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <User className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Informações básicas</p>
              <p className="text-xs text-muted-foreground">Dados usados para personalizar sua experiência</p>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-1.5 text-[10px] font-semibold text-primary">
            <div className="h-1.5 w-1.5 rounded-full bg-primary" />
            Conta ativa
          </div>
        </header>

        {/* Form content */}
        <div className="p-5 space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Name */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground" htmlFor="name">
                Nome completo
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                placeholder="Como você será identificado"
              />
            </div>

            {/* Image */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-foreground">Foto de perfil</label>
                <div className="flex rounded-lg border border-border-subtle bg-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => setImageTab("upload")}
                    className={`flex items-center gap-1 px-2 py-1 text-[10px] rounded-md transition-colors ${imageTab === "upload"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    <Upload className="h-3 w-3" />
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageTab("link")}
                    className={`flex items-center gap-1 px-2 py-1 text-[10px] rounded-md transition-colors ${imageTab === "link"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                      }`}
                  >
                    <LinkIcon className="h-3 w-3" />
                    Link
                  </button>
                </div>
              </div>

              {imageTab === "upload" ? (
                <div className="rounded-xl border border-border-subtle bg-surface-muted/20 p-3">
                  {isUploadThingFileUrl(image) ? (
                    <div className="flex items-center gap-4">
                      <Image src={image} alt="Avatar" width={56} height={56} loading="lazy" className="h-14 w-14 rounded-full object-cover border-2 border-primary/40" />
                      <button
                        type="button"
                        onClick={() => setImage("")}
                        className="flex items-center gap-1.5 text-xs text-danger hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remover foto
                      </button>
                    </div>
                  ) : (
                    <UploadDropzone
                      endpoint="imageUploader"
                      onClientUploadComplete={(res) => {
                        if (res?.[0]) {
                          setImage(res[0].ufsUrl);
                          setMsg("Imagem carregada! Clique em Salvar.");
                        }
                      }}
                      onUploadError={(error: Error) => {
                        setErr(`Erro no upload: ${error.message}`);
                      }}
                      appearance={{
                        button: "bg-primary text-primary-foreground text-xs px-4 py-1",
                        container: "w-full border-dashed border-2 border-border-subtle bg-surface-muted/20 rounded-lg p-4 h-28",
                        label: "text-primary hover:text-primary/80 text-xs",
                        allowedContent: "text-muted-foreground text-[10px]"
                      }}
                    />
                  )}
                </div>
              ) : (
                <>
                  <input
                    type="url"
                    value={image}
                    onChange={(e) => setImage(e.target.value)}
                    className="w-full rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    placeholder="https://..."
                  />
                  <p className="text-[10px] text-muted-foreground">Use um link de imagem quadrada</p>
                </>
              )}
            </div>
          </div>

          {/* Messages & Submit */}
          <div className="flex items-center justify-between gap-4 pt-2 border-t border-border-subtle/60">
            <div className="flex flex-col gap-1 text-xs">
              {msg && (
                <span className="flex items-center gap-1.5 text-primary">
                  <Check className="h-3.5 w-3.5" />
                  {msg}
                </span>
              )}
              {err && (
                <span className="flex items-center gap-1.5 text-danger">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {err}
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar alterações"}
            </button>
          </div>
        </div>
      </form>

      {/* Email Verification Card */}
      <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
        <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Mail className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Verificação de e-mail</p>
              <p className="text-xs text-muted-foreground">Aumente a segurança da sua conta</p>
            </div>
          </div>
          <div className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold ${verified
            ? "bg-primary/10 text-primary"
            : "bg-amber-500/10 text-amber-600"
            }`}>
            <div className={`h-1.5 w-1.5 rounded-full ${verified ? "bg-primary" : "bg-amber-500"}`} />
            {verified ? "Verificado" : "Pendente"}
          </div>
        </header>

        <div className="p-5 space-y-4">
          <div className="flex items-center gap-2 rounded-lg bg-surface-muted/30 px-3 py-2.5 text-xs">
            <Mail className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">E-mail:</span>
            <span className="font-medium text-foreground">{effectiveEmail}</span>
          </div>

          {emailVerificationMsg && (
            <div className="flex items-center gap-2 rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary">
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
            disabled={sendingVerification || verified}
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-xs font-medium text-foreground shadow-sm transition hover:bg-surface-muted disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {verified ? "E-mail já verificado" : sendingVerification ? "Enviando..." : "Enviar link de verificação"}
          </button>
        </div>
      </div>

      {/* Push Notifications Card */}
      <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
        <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Bell className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Notificações Push</p>
              <p className="text-xs text-muted-foreground">Receba alertas sobre mensagens e treinos</p>
            </div>
          </div>
        </header>

        <div className="p-5 space-y-4">
          <p className="text-xs text-muted-foreground">
            Ative as notificações push para receber alertas em tempo real sobre novas mensagens,
            treinos atribuídos e lembretes, mesmo quando não estiver usando o app.
          </p>
          <NotificationToggle variant="switch" />
        </div>
      </div>

      {/* Password Card */}
      <form onSubmit={onChangePassword} className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
        <header className="flex items-start gap-4 border-b border-border-subtle/60 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Shield className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Segurança e senha</p>
              <p className="text-xs text-muted-foreground">Troque sua senha periodicamente</p>
            </div>
          </div>
        </header>

        <div className="p-5 space-y-5">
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

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-border-subtle/60">
            <div className="flex flex-col gap-1 text-xs">
              {pwdMsg && (
                <span className="flex items-center gap-1.5 text-primary">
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
              disabled={changingPwd}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {changingPwd ? "Alterando..." : "Alterar senha"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
