import React, { useState } from 'react';
import { X, Download, Copy, Check, FileCode, BookOpen, ShieldCheck, Sparkles, Smartphone, CheckCircle2, Globe, Play, Ban, RefreshCw } from 'lucide-react';

interface SmaliKitModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SMALI_ASH_ALERT_3_BUTTONS = `.class public Lcom/ash/mod/dialog/AshAlert;
.super Ljava/lang/Object;
.source "AshAlert.smali"

# Direct methods
.method public constructor <init>()V
    .registers 1

    .prologue
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method

# Activity entry point
.method public static show(Landroid/app/Activity;)V
    .registers 2

    .prologue
    if-nez p0, :cond_0

    return-void

    :cond_0
    invoke-static {p0}, Lcom/ash/mod/dialog/AshAlert;->show(Landroid/content/Context;)V

    return-void
.end method

# Context entry point
.method public static show(Landroid/content/Context;)V
    .registers 5

    .prologue
    if-nez p0, :cond_0

    return-void

    :cond_0
    :try_start_0
    # 1. Check SharedPreferences: If "dont_show" is true, skip dialog completely!
    const-string v0, "ash_dialog_prefs"

    const/4 v1, 0x0

    invoke-virtual {p0, v0, v1}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;

    move-result-object v0

    const-string v1, "dont_show"

    const/4 v2, 0x0

    invoke-interface {v0, v1, v2}, Landroid/content/SharedPreferences;->getBoolean(Ljava/lang/String;Z)Z

    move-result v0

    if-eqz v0, :cond_1

    return-void

    :cond_1
    # 2. Build Android Alert Dialog
    new-instance v0, Landroid/app/AlertDialog$Builder;

    invoke-direct {v0, p0}, Landroid/app/AlertDialog$Builder;-><init>(Landroid/content/Context;)V

    const-string v1, "🔥 MODDED BY ASH APK STORE"

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setTitle(Ljava/lang/CharSequence;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    const-string v1, "⚡ Welcome to Modded Version!\\n\\n✨ Features:\\n• All Premium Unlocked\\n• Ad-Free High Speed\\n• 100% Virus-Free & Safe\\n\\nLatest games & updates ke liye hamari website par visit karein!"

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setMessage(Ljava/lang/CharSequence;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    const/4 v1, 0x0

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setCancelable(Z)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Button 1 (Positive) -> "🌐 VISIT WEBSITE" (Opens https://ash-apk-store.onrender.com)
    const-string v1, "🌐 VISIT WEBSITE"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$1;

    invoke-direct {v2, p0}, Lcom/ash/mod/dialog/AshAlert$1;-><init>(Landroid/content/Context;)V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setPositiveButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Button 2 (Negative) -> "❌ DON'T SHOW AGAIN" (Saves preference & skips future popups)
    const-string v1, "DON'T SHOW AGAIN"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$2;

    invoke-direct {v2, p0}, Lcom/ash/mod/dialog/AshAlert$2;-><init>(Landroid/content/Context;)V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setNegativeButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Button 3 (Neutral) -> "🎮 START GAME" (Dismisses dialog for current launch)
    const-string v1, "START GAME"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$3;

    invoke-direct {v2}, Lcom/ash/mod/dialog/AshAlert$3;-><init>()V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setNeutralButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    invoke-virtual {v0}, Landroid/app/AlertDialog$Builder;->create()Landroid/app/AlertDialog;

    move-result-object v0

    invoke-virtual {v0}, Landroid/app/AlertDialog$Builder;->show()V
    :try_end_0
    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0

    :goto_0
    return-void

    :catch_0
    move-exception v0

    goto :goto_0
.end method

# Helper to reset 'dont_show' preference if needed
.method public static resetPreference(Landroid/content/Context;)V
    .registers 4

    .prologue
    if-nez p0, :cond_0

    return-void

    :cond_0
    :try_start_0
    const-string v0, "ash_dialog_prefs"

    const/4 v1, 0x0

    invoke-virtual {p0, v0, v1}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;

    move-result-object v0

    invoke-interface {v0}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;

    move-result-object v0

    const-string v1, "dont_show"

    const/4 v2, 0x0

    invoke-interface {v0, v1, v2}, Landroid/content/SharedPreferences$Editor;->putBoolean(Ljava/lang/String;Z)Landroid/content/SharedPreferences$Editor;

    move-result-object v0

    invoke-interface {v0}, Landroid/content/SharedPreferences$Editor;->apply()V
    :try_end_0
    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0

    :goto_0
    return-void

    :catch_0
    move-exception v0

    goto :goto_0
.end method`;

export const SMALI_ASH_ALERT_1 = `.class Lcom/ash/mod/dialog/AshAlert$1;
.super Ljava/lang/Object;
.source "AshAlert.smali"

# interfaces
.implements Landroid/content/DialogInterface$OnClickListener;

# annotations
.annotation system Ldalvik/annotation/EnclosingMethod;
    value = Lcom/ash/mod/dialog/AshAlert;->show(Landroid/content/Context;)V
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x0
    name = null
.end annotation

# instance fields
.field final synthetic val$ctx:Landroid/content/Context;

# direct methods
.method constructor <init>(Landroid/content/Context;)V
    .registers 2

    .prologue
    iput-object p1, p0, Lcom/ash/mod/dialog/AshAlert$1;->val$ctx:Landroid/content/Context;

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method

# virtual methods
.method public onClick(Landroid/content/DialogInterface;I)V
    .registers 7

    .prologue
    :try_start_0
    new-instance v0, Landroid/content/Intent;

    const-string v1, "android.intent.action.VIEW"

    const-string v2, "https://ash-apk-store.onrender.com"

    invoke-static {v2}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;

    move-result-object v2

    invoke-direct {v0, v1, v2}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V

    const/high16 v1, 0x10000000

    invoke-virtual {v0, v1}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;

    iget-object v1, p0, Lcom/ash/mod/dialog/AshAlert$1;->val$ctx:Landroid/content/Context;

    if-eqz v1, :cond_0

    invoke-virtual {v1, v0}, Landroid/content/Context;->startActivity(Landroid/content/Intent;)V
    :try_end_0
    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0

    :cond_0
    :goto_0
    if-eqz p1, :cond_1

    invoke-interface {p1}, Landroid/content/DialogInterface;->dismiss()V

    :cond_1
    return-void

    :catch_0
    move-exception v0

    goto :goto_0
.end method`;

export const SMALI_ASH_ALERT_2 = `.class Lcom/ash/mod/dialog/AshAlert$2;
.super Ljava/lang/Object;
.source "AshAlert.smali"

# interfaces
.implements Landroid/content/DialogInterface$OnClickListener;

# annotations
.annotation system Ldalvik/annotation/EnclosingMethod;
    value = Lcom/ash/mod/dialog/AshAlert;->show(Landroid/content/Context;)V
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x0
    name = null
.end annotation

# instance fields
.field final synthetic val$ctx:Landroid/content/Context;

# direct methods
.method constructor <init>(Landroid/content/Context;)V
    .registers 2

    .prologue
    iput-object p1, p0, Lcom/ash/mod/dialog/AshAlert$2;->val$ctx:Landroid/content/Context;

    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method

# virtual methods
.method public onClick(Landroid/content/DialogInterface;I)V
    .registers 7

    .prologue
    :try_start_0
    # Save dont_show = true in SharedPreferences
    iget-object v0, p0, Lcom/ash/mod/dialog/AshAlert$2;->val$ctx:Landroid/content/Context;

    if-eqz v0, :cond_0

    const-string v1, "ash_dialog_prefs"

    const/4 v2, 0x0

    invoke-virtual {v0, v1, v2}, Landroid/content/Context;->getSharedPreferences(Ljava/lang/String;I)Landroid/content/SharedPreferences;

    move-result-object v0

    invoke-interface {v0}, Landroid/content/SharedPreferences;->edit()Landroid/content/SharedPreferences$Editor;

    move-result-object v0

    const-string v1, "dont_show"

    const/4 v2, 0x1

    invoke-interface {v0, v1, v2}, Landroid/content/SharedPreferences$Editor;->putBoolean(Ljava/lang/String;Z)Landroid/content/SharedPreferences$Editor;

    move-result-object v0

    invoke-interface {v0}, Landroid/content/SharedPreferences$Editor;->apply()V
    :try_end_0
    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0

    :cond_0
    :goto_0
    if-eqz p1, :cond_1

    invoke-interface {p1}, Landroid/content/DialogInterface;->dismiss()V

    :cond_1
    return-void

    :catch_0
    move-exception v0

    goto :goto_0
.end method`;

export const SMALI_ASH_ALERT_3 = `.class Lcom/ash/mod/dialog/AshAlert$3;
.super Ljava/lang/Object;
.source "AshAlert.smali"

# interfaces
.implements Landroid/content/DialogInterface$OnClickListener;

# annotations
.annotation system Ldalvik/annotation/EnclosingMethod;
    value = Lcom/ash/mod/dialog/AshAlert;->show(Landroid/content/Context;)V
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x0
    name = null
.end annotation

# direct methods
.method constructor <init>()V
    .registers 1

    .prologue
    invoke-direct {p0}, Ljava/lang/Object;-><init>()V

    return-void
.end method

# virtual methods
.method public onClick(Landroid/content/DialogInterface;I)V
    .registers 3

    .prologue
    if-eqz p1, :cond_0

    invoke-interface {p1}, Landroid/content/DialogInterface;->dismiss()V

    :cond_0
    return-void
.end method`;

export const HOOK_CODE = `invoke-static {p0}, Lcom/ash/mod/dialog/AshAlert;->show(Landroid/app/Activity;)V`;

export const README_HINDI = `=======================================================
🚀 ASH APK STORE - 1-CLICK DIALOG HOOK INJECTION (MT MANAGER)
=======================================================

[✨ TEEN BUTTONS KI WORKING]
1. "🌐 VISIT WEBSITE" -> Website khulegi (https://ash-apk-store.onrender.com)
2. "DON'T SHOW AGAIN" -> SharedPreferences me save ho jayega ('dont_show = true'). Agli baar app open karne par popup automatically skip ho jayega aur bilkul nahi aayega!
3. "START GAME" -> Dialog close hoke turant game shuru ho jayega.

[STEP 1 - FILES EXTRACT / ADD]
- Is ZIP ke andar jo 'com' folder hai, use MT Manager me APK khol kar classes.dex me directly 'com' folder add/merge karein.
- Folder structure must be:
    com/ash/mod/dialog/AshAlert.smali
    com/ash/mod/dialog/AshAlert$1.smali
    com/ash/mod/dialog/AshAlert$2.smali
    com/ash/mod/dialog/AshAlert$3.smali

[STEP 2 - HOOK INJECTION]
- MT Manager me 'Dex Editor Plus' se classes.dex open karein.
- Apne APK ki 'MainActivity.smali' search karein.
- Wahan method 'onCreate(Landroid/os/Bundle;)V' dhoondhein.
- Method ke andar 'return-void' se theek 1 line pehle ye hook code paste karein:

    invoke-static {p0}, Lcom/ash/mod/dialog/AshAlert;->show(Landroid/app/Activity;)V

  (Note: Agar Context use kar rahe hain toh:
    invoke-static {p0}, Lcom/ash/mod/dialog/AshAlert;->show(Landroid/content/Context;)V
   dono method available hain!)

[STEP 3 - SAVE & SIGN]
- Save karein, Compile karein aur Auto-Sign karke install karein!
=======================================================`;

export const SmaliKitModal: React.FC<SmaliKitModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'preview' | 'hook' | 'alert' | 'alert1' | 'alert2' | 'alert3' | 'readme'>('preview');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  
  // Simulator state
  const [simPrefSaved, setSimPrefSaved] = useState(false);
  const [simAlertClosed, setSimAlertClosed] = useState(false);
  const [simFeedback, setSimFeedback] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => {
      setCopiedKey(null);
    }, 2000);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const res = await fetch('/api/download-dialog-kit?v=20261004_v4', {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'AshDialog_Kit.zip';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      window.location.href = '/api/download-dialog-kit?v=20261004_v4';
    } finally {
      setDownloading(false);
    }
  };

  const triggerSimAction = (action: 'website' | 'dont_show' | 'start_game') => {
    if (action === 'website') {
      setSimFeedback('🌐 Website Open Action: https://ash-apk-store.onrender.com');
      window.open('https://ash-apk-store.onrender.com', '_blank');
      setSimAlertClosed(true);
    } else if (action === 'dont_show') {
      setSimPrefSaved(true);
      setSimAlertClosed(true);
      setSimFeedback('✅ "DON\'T SHOW AGAIN" Clicked: Preference saved in SharedPreferences (dont_show = true). Next app launch will bypass popup automatically!');
    } else if (action === 'start_game') {
      setSimAlertClosed(true);
      setSimFeedback('🎮 "START GAME" Clicked: Dialog dismissed. Game begins immediately!');
    }
  };

  const resetSimulator = () => {
    setSimPrefSaved(false);
    setSimAlertClosed(false);
    setSimFeedback(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white font-bold text-sm shadow-sm">
              🛠️
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                AshApk Mod Dialog Kit (with Don't Show Again)
                <span className="px-1.5 py-0.5 text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded font-black uppercase">
                  v4 Updated
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                🌐 Visit Website • ❌ Don't Show Again • 🎮 Start Game • MT Manager Tested
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action bar: Fast Download */}
        <div className="p-3 sm:p-4 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-100 dark:border-emerald-900/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Ready-to-use ZIP (Includes AshAlert.smali, $1, $2, $3 + ReadMe)</span>
          </div>
          <button
            onClick={handleDownloadZip}
            disabled={downloading}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs sm:text-sm rounded-xl shadow flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" />
            <span>{downloading ? 'Downloading...' : '⚡ Download ZIP (AshDialog_Kit.zip)'}</span>
          </button>
        </div>

        {/* Hook Snippet Banner */}
        <div className="px-5 pt-3 pb-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1 flex items-center justify-between">
            <span>⚡ Hook Line (Paste in MainActivity onCreate):</span>
            <button
              onClick={() => copyToClipboard(HOOK_CODE, 'hook_quick')}
              className="text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer font-bold lowercase text-[11px]"
            >
              {copiedKey === 'hook_quick' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'hook_quick' ? 'copied!' : 'copy hook line'}</span>
            </button>
          </div>
          <div className="bg-slate-900 text-emerald-300 font-mono text-xs p-2.5 rounded-xl border border-slate-800 flex items-center justify-between overflow-x-auto">
            <code>{HOOK_CODE}</code>
          </div>
        </div>

        {/* Tab selection */}
        <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-none text-xs font-bold">
          <button
            onClick={() => setActiveTab('preview')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'preview'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>📱 Live Dialog Preview</span>
          </button>
          <button
            onClick={() => setActiveTab('hook')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'hook'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>MT Manager Guide</span>
          </button>
          <button
            onClick={() => setActiveTab('alert')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'alert'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>AshAlert.smali</span>
          </button>
          <button
            onClick={() => setActiveTab('alert1')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'alert1'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>AshAlert$1.smali (Website)</span>
          </button>
          <button
            onClick={() => setActiveTab('alert2')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'alert2'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>AshAlert$2.smali (Don't Show)</span>
          </button>
          <button
            onClick={() => setActiveTab('alert3')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'alert3'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>AshAlert$3.smali (Start Game)</span>
          </button>
          <button
            onClick={() => setActiveTab('readme')}
            className={`pb-2 px-2.5 transition border-b-2 flex items-center gap-1.5 shrink-0 cursor-pointer ${
              activeTab === 'readme'
                ? 'border-emerald-600 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400'
            }`}
          >
            <span>ReadMe.txt</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs">
          {/* TAB 1: Live Interactive Mobile Preview */}
          {activeTab === 'preview' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-400 font-medium">
                  Ye dekhein mobile me Dialog kaisa dikhega aur buttons kaise kaam karenge:
                </span>
                {simAlertClosed && (
                  <button
                    onClick={resetSimulator}
                    className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 rounded-lg font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reset Popup Test</span>
                  </button>
                )}
              </div>

              {/* Simulated Mobile Screen */}
              <div className="p-4 sm:p-6 rounded-2xl bg-gradient-to-b from-slate-900 via-slate-800 to-slate-950 border border-slate-700 shadow-xl flex flex-col items-center justify-center min-h-[260px] relative overflow-hidden">
                {!simAlertClosed ? (
                  <div className="w-full max-w-sm bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl p-4 text-white animate-in zoom-in-95 duration-200 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="text-base">🔥</span>
                      <h4 className="font-extrabold text-sm sm:text-base text-amber-400 tracking-wide">
                        MODDED BY ASH APK STORE
                      </h4>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
                      ⚡ Welcome to Modded Version!
                      {'\n\n'}
                      ✨ Features:
                      {'\n'}• All Premium Unlocked
                      {'\n'}• Ad-Free High Speed
                      {'\n'}• 100% Virus-Free & Safe
                      {'\n\n'}
                      Latest games & updates ke liye hamari website par visit karein!
                    </p>

                    {/* The 3 Buttons in Dialog */}
                    <div className="pt-2 flex flex-col sm:flex-row gap-2">
                      <button
                        onClick={() => triggerSimAction('website')}
                        className="flex-1 py-2 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-center shadow-md flex items-center justify-center gap-1.5 cursor-pointer text-xs active:scale-95 transition"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>VISIT WEBSITE</span>
                      </button>

                      <button
                        onClick={() => triggerSimAction('dont_show')}
                        className="flex-1 py-2 px-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl text-center shadow-md flex items-center justify-center gap-1.5 cursor-pointer text-xs active:scale-95 transition"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>DON'T SHOW AGAIN</span>
                      </button>

                      <button
                        onClick={() => triggerSimAction('start_game')}
                        className="flex-1 py-2 px-2.5 bg-slate-700 hover:bg-slate-600 text-slate-100 font-bold rounded-xl text-center shadow-md flex items-center justify-center gap-1.5 cursor-pointer text-xs active:scale-95 transition"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>START GAME</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center space-y-3 p-4 animate-in fade-in">
                    <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
                      🎮
                    </div>
                    <div className="font-extrabold text-white text-base">Game Screen Active</div>
                    <p className="text-xs text-slate-300 max-w-sm mx-auto">
                      {simPrefSaved
                        ? '🔥 SharedPreferences me "dont_show = true" save ho chuka hai! Ab app jab bhi open hogi, dialog popup bypass ho jayega!'
                        : 'Dialog close ho gaya aur user direct game khel raha hai.'}
                    </p>
                    <button
                      onClick={resetSimulator}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs cursor-pointer shadow-lg inline-flex items-center gap-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Test Dialog Again
                    </button>
                  </div>
                )}
              </div>

              {simFeedback && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span className="font-medium text-xs">{simFeedback}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5" /> 1. VISIT WEBSITE
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    URL: <code className="text-emerald-600 dark:text-emerald-300">https://ash-apk-store.onrender.com</code> browser me khulta hai.
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                    <Ban className="w-3.5 h-3.5" /> 2. DON'T SHOW AGAIN
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Android SharedPreferences me save karta hai. Agle launch par popup bilkul nahi aayega!
                  </p>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                  <div className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Play className="w-3.5 h-3.5" /> 3. START GAME
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Dialog ko dismiss karke user ko game me le jata hai.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MT Manager Step by Step Guide */}
          {activeTab === 'hook' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="font-extrabold text-sm text-slate-800 dark:text-slate-100">
                  📱 MT Manager me 3 Steps me kaise lagayein:
                </div>
                <ol className="list-decimal pl-5 space-y-2.5 text-slate-600 dark:text-slate-300">
                  <li>
                    <strong className="text-slate-800 dark:text-slate-100">ZIP File Extract / Add:</strong> MT Manager me APK par click karein -&gt; View karein -&gt; classes.dex open karein ya ZIP ka <code>com</code> folder direct classes.dex me add/merge karein. (Folder structure: <code>com/ash/mod/dialog/AshAlert.smali</code>)
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-100">MainActivity me Hook lagayein:</strong> Dex Editor Plus se <code>MainActivity.smali</code> search karein. Method <code>onCreate(Landroid/os/Bundle;)V</code> dhoondhein aur uske andar <code>return-void</code> se theek upar ye line paste karein:
                    <div className="mt-1.5 bg-slate-900 text-emerald-300 font-mono p-2 rounded-lg flex items-center justify-between">
                      <code>{HOOK_CODE}</code>
                      <button
                        onClick={() => copyToClipboard(HOOK_CODE, 'hook_step')}
                        className="p-1 text-slate-400 hover:text-emerald-400 cursor-pointer"
                        title="Copy"
                      >
                        {copiedKey === 'hook_step' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </li>
                  <li>
                    <strong className="text-slate-800 dark:text-slate-100">Save & Auto-Sign:</strong> Save karke back aaiye, Compile aur Auto-Sign tick karke APK install karein!
                  </li>
                </ol>
              </div>

              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[11px] space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  Context Support Available:
                </p>
                <p>
                  Agar aapki class Activity nahi balki Context pass karti hai, toh dono methods support hain:
                  <code className="block mt-1 font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 p-1.5 rounded">
                    invoke-static &#123;p0&#125;, Lcom/ash/mod/dialog/AshAlert;-&gt;show(Landroid/content/Context;)V
                  </code>
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: AshAlert.smali */}
          {activeTab === 'alert' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 text-[11px]">Path: com/ash/mod/dialog/AshAlert.smali</span>
                <button
                  onClick={() => copyToClipboard(SMALI_ASH_ALERT_3_BUTTONS, 'smali_main')}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  {copiedKey === 'smali_main' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'smali_main' ? 'Copied' : 'Copy All Smali'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-200 font-mono text-[11px] rounded-xl overflow-x-auto max-h-80 scrollbar-thin">
                {SMALI_ASH_ALERT_3_BUTTONS}
              </pre>
            </div>
          )}

          {/* TAB 4: AshAlert$1.smali */}
          {activeTab === 'alert1' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 text-[11px]">Path: com/ash/mod/dialog/AshAlert$1.smali (Website Link)</span>
                <button
                  onClick={() => copyToClipboard(SMALI_ASH_ALERT_1, 'smali_1')}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  {copiedKey === 'smali_1' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'smali_1' ? 'Copied' : 'Copy All Smali'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-200 font-mono text-[11px] rounded-xl overflow-x-auto max-h-80 scrollbar-thin">
                {SMALI_ASH_ALERT_1}
              </pre>
            </div>
          )}

          {/* TAB 5: AshAlert$2.smali */}
          {activeTab === 'alert2' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 text-[11px]">Path: com/ash/mod/dialog/AshAlert$2.smali (Don't Show Again)</span>
                <button
                  onClick={() => copyToClipboard(SMALI_ASH_ALERT_2, 'smali_2')}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  {copiedKey === 'smali_2' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'smali_2' ? 'Copied' : 'Copy All Smali'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-200 font-mono text-[11px] rounded-xl overflow-x-auto max-h-80 scrollbar-thin">
                {SMALI_ASH_ALERT_2}
              </pre>
            </div>
          )}

          {/* TAB 6: AshAlert$3.smali */}
          {activeTab === 'alert3' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 text-[11px]">Path: com/ash/mod/dialog/AshAlert$3.smali (Start Game)</span>
                <button
                  onClick={() => copyToClipboard(SMALI_ASH_ALERT_3, 'smali_3')}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  {copiedKey === 'smali_3' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'smali_3' ? 'Copied' : 'Copy All Smali'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-200 font-mono text-[11px] rounded-xl overflow-x-auto max-h-80 scrollbar-thin">
                {SMALI_ASH_ALERT_3}
              </pre>
            </div>
          )}

          {/* TAB 7: ReadMe.txt */}
          {activeTab === 'readme' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-slate-500 text-[11px]">ReadMe.txt</span>
                <button
                  onClick={() => copyToClipboard(README_HINDI, 'readme_txt')}
                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  {copiedKey === 'readme_txt' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'readme_txt' ? 'Copied' : 'Copy Text'}</span>
                </button>
              </div>
              <pre className="p-3 bg-slate-900 text-slate-200 font-mono text-[11px] rounded-xl overflow-x-auto whitespace-pre-wrap max-h-80 scrollbar-thin">
                {README_HINDI}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 flex items-center justify-between text-xs">
          <span className="text-slate-400">Ash APK Store Modding Tools • 100% Tested</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 rounded-lg font-bold cursor-pointer transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
