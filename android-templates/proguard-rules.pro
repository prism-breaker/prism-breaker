# =============================================================================
# 프리즘 브레이커 — ProGuard / R8 규칙 (AdMob + Capacitor 호환 기본값)
# -----------------------------------------------------------------------------
# · android/app/build.gradle 의 release 빌드에서 minifyEnabled 를 true 로 켤 때 적용됩니다.
#   (기본 템플릿은 minifyEnabled false 로, 이 파일은 그대로 두어도 안전합니다)
# · Google Mobile Ads SDK / UMP / Capacitor / AdMob 플러그인의 리플렉션·JS 인터페이스가
#   난독화로 깨지지 않도록 최소한의 keep 규칙만 담았습니다.
# =============================================================================

# ---- Google Mobile Ads SDK (AdMob) -----------------------------------------
-keep public class com.google.android.gms.ads.** { public *; }
-keep public class com.google.ads.** { public *; }
-keep class com.google.android.gms.common.GooglePlayServicesUtil { *; }
-keep class com.google.android.gms.ads.identifier.** { *; }
-dontwarn com.google.android.gms.ads.**

# ---- User Messaging Platform (UMP, 동의 관리) -------------------------------
-keep class com.google.android.ump.** { *; }
-dontwarn com.google.android.ump.**

# ---- Capacitor 코어 ---------------------------------------------------------
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod public *;
}
-keepclassmembers class * {
    @com.getcapacitor.annotation.CapacitorPlugin *;
}

# ---- @capacitor-community/admob 플러그인 ------------------------------------
-keep class com.getcapacitor.community.admob.** { *; }
-dontwarn com.getcapacitor.community.admob.**

# ---- WebView JavaScript 인터페이스 / 어노테이션 ------------------------------
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
