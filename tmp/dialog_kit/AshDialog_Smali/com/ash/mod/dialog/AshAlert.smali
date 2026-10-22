.class public Lcom/ash/mod/dialog/AshAlert;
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
    :try_start_0
    new-instance v0, Landroid/app/AlertDialog$Builder;

    invoke-direct {v0, p0}, Landroid/app/AlertDialog$Builder;-><init>(Landroid/content/Context;)V

    const-string v1, "🔥 MODDED BY ASH APK STORE"

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setTitle(Ljava/lang/CharSequence;)Landroid/app/AlertDialog$Builder;

    const-string v1, "⚡ Welcome to Modded Version!\n\n✨ Features:\n• All Premium Unlocked\n• Ad-Free High Speed\n• 100% Virus-Free & Safe\n\nLatest games aur updates ke liye hamari website par visit karein!"

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setMessage(Ljava/lang/CharSequence;)Landroid/app/AlertDialog$Builder;

    const/4 v1, 0x0

    invoke-virtual {v0, v1}, Landroid/app/AlertDialog$Builder;->setCancelable(Z)Landroid/app/AlertDialog$Builder;

    # Positive Button -> "🌐 VISIT WEBSITE"
    const-string v1, "🌐 VISIT WEBSITE"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$1;

    invoke-direct {v2, p0}, Lcom/ash/mod/dialog/AshAlert$1;-><init>(Landroid/app/Activity;)V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setPositiveButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    # Negative Button -> "CONTINUE"
    const-string v1, "START GAME"

    new-instance v2, Lcom/ash/mod/dialog/AshAlert$2;

    invoke-direct {v2}, Lcom/ash/mod/dialog/AshAlert$2;-><init>()V

    invoke-virtual {v0, v1, v2}, Landroid/app/AlertDialog$Builder;->setNegativeButton(Ljava/lang/CharSequence;Landroid/content/DialogInterface$OnClickListener;)Landroid/app/AlertDialog$Builder;

    invoke-virtual {v0}, Landroid/app/AlertDialog$Builder;->create()Landroid/app/AlertDialog;

    move-result-object v0

    invoke-virtual {v0}, Landroid/app/AlertDialog;->show()V
    :try_end_0
    .catch Ljava/lang/Exception; {:try_start_0 .. :try_end_0} :catch_0

    :goto_0
    return-void

    :catch_0
    move-exception v0

    goto :goto_0
.end method
