import os
import shutil
import zipfile

readme_content = """=======================================================
🚀 ASH APK STORE - 1-CLICK DIALOG HOOK INJECTION (MT MANAGER)
=======================================================

[✨ NEW FEATURES IN THIS VERSION]
1. 🌐 "VISIT WEBSITE" Button -> Opens https://ash-apk-store.onrender.com in browser.
2. ❌ "DON'T SHOW AGAIN" Button -> Saves preference in SharedPreferences so dialog never appears again!
3. 🎮 "START GAME" Button -> Dismisses dialog for current launch without saving 'don't show again'.
4. 🛡️ 100% Crash-Proof: Protected with Try-Catch everywhere.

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
=======================================================
"""

ash_alert = """.class public Lcom/ash/mod/dialog/AshAlert;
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
    # Check SharedPreferences: If "dont_show" is true, do not display dialog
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

    # Positive Button -> "🌐 VISIT WEBSITE" (Opens Link)
    const-string v1, "🌐 VISIT WEBSITE"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$1;

    invoke-direct {v2, p0}, Lcom/ash/mod/dialog/AshAlert$1;-><init>(Landroid/content/Context;)V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setPositiveButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Negative Button -> "DON'T SHOW AGAIN" (Saves preference & dismisses)
    const-string v1, "DON'T SHOW AGAIN"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$2;

    invoke-direct {v2, p0}, Lcom/ash/mod/dialog/AshAlert$2;-><init>(Landroid/content/Context;)V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setNegativeButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Neutral Button -> "START GAME" (Dismisses dialog for current launch)
    const-string v1, "START GAME"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$3;

    invoke-direct {v2}, Lcom/ash/mod/dialog/AshAlert$3;-><init>()V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setNeutralButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    invoke-virtual {v0}, Landroid/app/AlertDialog$Builder;->create()Landroid/app/AlertDialog;

    move-result-object v0

    invoke-virtual {v0}, Landroid/app/AlertDialog;->show()V
    :try_end_0
    .catch Ljava/lang/Throwable; {:try_start_0 .. :try_end_0} :catch_0

    :goto_0
    return-void

    :catch_0
    move-exception v0

    goto :goto_0
.end method

# Optional reset preference helper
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
.end method
"""

ash_alert_1 = """.class Lcom/ash/mod/dialog/AshAlert$1;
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
.end method
"""

ash_alert_2 = """.class Lcom/ash/mod/dialog/AshAlert$2;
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
.end method
"""

ash_alert_3 = """.class Lcom/ash/mod/dialog/AshAlert$3;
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
.end method
"""

dest_dirs = [
    'public/uploads',
    'public/downloads',
    'uploads',
    '/tmp'
]

for d in dest_dirs:
    os.makedirs(d, exist_ok=True)

primary_zip = 'public/uploads/AshDialog_Kit.zip'
if os.path.exists(primary_zip):
    os.remove(primary_zip)

with zipfile.ZipFile(primary_zip, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('ReadMe.txt', readme_content)
    z.writestr('com/ash/mod/dialog/AshAlert.smali', ash_alert)
    z.writestr('com/ash/mod/dialog/AshAlert$1.smali', ash_alert_1)
    z.writestr('com/ash/mod/dialog/AshAlert$2.smali', ash_alert_2)
    z.writestr('com/ash/mod/dialog/AshAlert$3.smali', ash_alert_3)

# Copy to all locations
copy_targets = [
    'public/downloads/AshDialog_Kit.zip',
    'uploads/AshDialog_Kit.zip',
    '/tmp/AshDialog_Kit.zip',
    'public/uploads/AshDialog_Kit_v2.zip',
    'public/downloads/AshDialog_Kit_v2.zip'
]

for t in copy_targets:
    shutil.copyfile(primary_zip, t)

print(f"Generated clean zip at {primary_zip}, size: {os.path.getsize(primary_zip)} bytes")
with zipfile.ZipFile(primary_zip, 'r') as z:
    for info in z.infolist():
        print(f"  - {info.filename} ({info.file_size} bytes)")
