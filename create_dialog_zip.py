import zipfile
import os
import shutil

readme_content = """# =======================================================
# 🚀 ASH APK STORE - 1-CLICK DIALOG HOOK INJECTION (FIXED & TESTED)
# =======================================================

# [STEP 1]
# MT Manager me is zip ko open/extract karein.
# 'com' folder ko direct apne APK ke andar 'Add' karein.

# [STEP 2]
# Apne APK ke MainActivity.smali me jayein (Dex Editor Plus me).
# Wahan onCreate(Landroid/os/Bundle;)V method dhoondhein.
# Aur 'return-void' se theek pehle neeche di gayi 1 line paste kar dein:

invoke-static {p0}, Lcom/ash/mod/dialog/AshAlert;->show(Landroid/app/Activity;)V

# [STEP 3]
# Save karein, Compile karein aur Auto-Sign karke APK install karein!
# Game start hote hi 'VISIT WEBSITE' aur 'START GAME' popup aayega!
# =======================================================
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

.method public static show(Landroid/app/Activity;)V
    .registers 5

    .prologue
    if-nez p0, :cond_0

    return-void

    :cond_0
    :try_start_0
    new-instance v0, Landroid/app/AlertDialog$Builder;

    invoke-direct {v0, p0}, Landroid/app/AlertDialog$Builder;-><init>(Landroid/content/Context;)V

    const-string v1, "🔥 MODDED BY ASH APK STORE"

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setTitle(Ljava/lang/CharSequence;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    const-string v1, "⚡ Welcome to Modded Version!\\n\\n✨ Features:\\n• All Premium Unlocked\\n• Ad-Free High Speed\\n• 100% Virus-Free & Safe\\n\\nLatest games aur updates ke liye hamari website par visit karein!"

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setMessage(Ljava/lang/CharSequence;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    const/4 v1, 0x0

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setCancelable(Z)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Positive Button -> VISIT WEBSITE
    const-string v1, "🌐 VISIT WEBSITE"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$1;

    invoke-direct {v2, p0}, Lcom/ash/mod/dialog/AshAlert$1;-><init>(Landroid/app/Activity;)V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setPositiveButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    move-result-object v0

    # Negative Button -> START GAME
    const-string v1, "START GAME"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$2;

    invoke-direct {v2}, Lcom/ash/mod/dialog/AshAlert$2;-><init>()V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setNegativeButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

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
"""

ash_alert_1 = """.class Lcom/ash/mod/dialog/AshAlert$1;
.super Ljava/lang/Object;
.source "AshAlert.smali"

# interfaces
.implements Landroid/content/DialogInterface$OnClickListener;

# annotations
.annotation system Ldalvik/annotation/EnclosingMethod;
    value = Lcom/ash/mod/dialog/AshAlert;->show(Landroid/app/Activity;)V
.end annotation

.annotation system Ldalvik/annotation/InnerClass;
    accessFlags = 0x0
    name = null
.end annotation

# instance fields
.field final synthetic val$act:Landroid/app/Activity;

# direct methods
.method constructor <init>(Landroid/app/Activity;)V
    .registers 2

    .prologue
    iput-object p1, p0, Lcom/ash/mod/dialog/AshAlert$1;->val$act:Landroid/app/Activity;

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

    # 👇 Website URL
    const-string v2, "https://ash-apk-store.onrender.com"

    invoke-static {v2}, Landroid/net/Uri;->parse(Ljava/lang/String;)Landroid/net/Uri;

    move-result-object v2

    invoke-direct {v0, v1, v2}, Landroid/content/Intent;-><init>(Ljava/lang/String;Landroid/net/Uri;)V

    const/high16 v1, 0x10000000

    invoke-virtual {v0, v1}, Landroid/content/Intent;->setFlags(I)Landroid/content/Intent;

    iget-object v1, p0, Lcom/ash/mod/dialog/AshAlert$1;->val$act:Landroid/app/Activity;

    if-eqz v1, :cond_0

    invoke-virtual {v1, v0}, Landroid/app/Activity;->startActivity(Landroid/content/Intent;)V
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
    value = Lcom/ash/mod/dialog/AshAlert;->show(Landroid/app/Activity;)V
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

os.makedirs('public/uploads', exist_ok=True)
os.makedirs('public/downloads', exist_ok=True)

zip_path = 'public/uploads/AshDialog_Kit.zip'
if os.path.exists(zip_path):
    os.remove(zip_path)

with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('ReadMe.smali', readme_content)
    z.writestr('com/ash/mod/dialog/AshAlert.smali', ash_alert)
    z.writestr('com/ash/mod/dialog/AshAlert$1.smali', ash_alert_1)
    z.writestr('com/ash/mod/dialog/AshAlert$2.smali', ash_alert_2)

shutil.copyfile(zip_path, 'public/downloads/AshDialog_Kit.zip')

print('SUCCESS! ZIP size:', os.path.getsize(zip_path), 'bytes')
with zipfile.ZipFile(zip_path, 'r') as z:
    for info in z.infolist():
        print('-', info.filename, f'({info.file_size} bytes)')
