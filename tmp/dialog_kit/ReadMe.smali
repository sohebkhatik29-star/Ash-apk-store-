# =======================================================
# 🚀 ASH APK STORE - 1-CLICK DIALOG HOOK INJECTION
# =======================================================

# [STEP 1]
# Is zip me se 'classes2.dex' ya Smali folder ko apne APK me Add karein.
# (Agar aapke APK me pehle se classes2.dex hai, toh iska naam badal kar
#  classes3.dex ya classes4.dex kar dein).

# [STEP 2]
# Apne APK ke MainActivity.smali me jayein.
# Wahan onCreate(Landroid/os/Bundle;)V method dhoondhein.
# Aur 'return-void' se theek pehle neeche di gayi 1 line paste kar dein 👇

# ---------------- COPY BELOW CODE ----------------

invoke-static {p0}, Lcom/ash/mod/dialog/AshAlert;->show(Landroid/app/Activity;)V

# ---------------- COPY ABOVE CODE ----------------

# [STEP 3]
# Save karein, Compile karein aur Auto-Sign karke APK install karein!
# =======================================================
