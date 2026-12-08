package com.forja.app.apk;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

import com.android.apksig.ApkSigner;

/**
 * Monta o APK de um jogo a partir do APK modelo (player-template.apk):
 * troca o manifesto (pacote, nome, versão, orientação), o jogo (game-data.js)
 * e os ícones, e depois assina com apksig (v2).
 * Não depende de classes do Android: roda também no computador (teste).
 */
public final class ApkBuilder {
    public static final String TEMPLATE_PACKAGE = "com.forja.player";
    public static final String TEMPLATE_LABEL = "FORJA_APP_LABEL_000000000000000000000000";
    public static final String TEMPLATE_VERSION = "FORJA_VERSION_NAME_0000000000000000";
    public static final int SCREEN_SENSOR_LANDSCAPE = 6;
    public static final int SCREEN_SENSOR_PORTRAIT = 7;

    private static final Pattern ICON = Pattern.compile("res/mipmap[^/]*/ic_launcher\\.png");
    private static final Pattern ICON_FULL = Pattern.compile("res/mipmap[^/]*/ic_launcher_full\\.png");

    /** Redimensiona um PNG para size x size (no Android usa Bitmap; no PC, java.awt). */
    public interface IconScaler { byte[] scale(byte[] png, int size) throws Exception; }

    public interface Progress { void on(int pct, String msg); }

    public static final class Info {
        public String name = "Jogo";
        public String packageId = "com.forja.jogo";
        public String versionName = "1.0";
        public int versionCode = 1;
        public boolean portrait = false;
    }

    private ApkBuilder() {}

    /** Gera o APK sem assinatura em out. */
    public static void assemble(File template, Info info, byte[] gameJs, Map<String, byte[]> media, byte[] icon, byte[] adaptiveIcon,
                                IconScaler scaler, File out, Progress progress) throws Exception {
        if (!validPackage(info.packageId)) throw new IllegalArgumentException("ID do aplicativo inválido: " + info.packageId);
        if (info.name == null || info.name.trim().isEmpty()) info.name = "Jogo";
        Map<String, String> strings = new HashMap<>();
        strings.put(TEMPLATE_PACKAGE, info.packageId);
        strings.put(TEMPLATE_LABEL, info.name.trim());
        strings.put(TEMPLATE_VERSION, info.versionName == null || info.versionName.isEmpty() ? "1.0" : info.versionName);
        Map<String, Integer> ints = new HashMap<>();
        ints.put("versionCode", Math.max(1, info.versionCode));
        ints.put("screenOrientation", info.portrait ? SCREEN_SENSOR_PORTRAIT : SCREEN_SENSOR_LANDSCAPE);

        Map<Integer, byte[]> iconCache = new HashMap<>();
        Map<Integer, byte[]> fullCache = new HashMap<>();
        boolean sawManifest = false, sawGame = false;
        try (ZipFile zip = new ZipFile(template);
             OutputStream os = new BufferedOutputStream(new FileOutputStream(out), 1 << 16)) {
            ZipWriter zw = new ZipWriter(os);
            int total = zip.size(), i = 0;
            for (Enumeration<? extends ZipEntry> en = zip.entries(); en.hasMoreElements(); ) {
                ZipEntry e = en.nextElement();
                String name = e.getName();
                i++;
                if (e.isDirectory() || name.startsWith("META-INF/")) continue;
                if (progress != null && (i % 4 == 0)) progress.on(10 + (i * 50 / Math.max(1, total)), "Montando o APK");
                boolean stored = e.getMethod() == ZipEntry.STORED;
                byte[] data;
                if (name.equals("AndroidManifest.xml")) {
                    data = AxmlPatcher.patch(readAll(zip.getInputStream(e)), strings, ints);
                    sawManifest = true;
                    stored = false;
                } else if (name.equals("assets/www/game-data.js")) {
                    data = gameJs;
                    sawGame = true;
                    stored = false;
                } else if (icon != null && ICON.matcher(name).matches()) {
                    byte[] orig = readAll(zip.getInputStream(e));
                    int sz = pngWidth(orig);
                    data = iconCache.get(sz);
                    if (data == null) { data = scaler.scale(icon, sz); iconCache.put(sz, data); }
                } else if (ICON_FULL.matcher(name).matches() && (adaptiveIcon != null || icon != null)) {
                    byte[] orig = readAll(zip.getInputStream(e));
                    int sz = pngWidth(orig);
                    data = fullCache.get(sz);
                    if (data == null) { data = scaler.scale(adaptiveIcon != null ? adaptiveIcon : icon, sz); fullCache.put(sz, data); }
                } else {
                    data = readAll(zip.getInputStream(e));
                }
                // resources.arsc precisa ficar sem compressão e alinhado (Android 11+)
                if (name.equals("resources.arsc")) stored = true;
                zw.add(name, data, !stored, 4);
            }
            if (!sawGame) zw.add("assets/www/game-data.js", gameJs, true, 4);
            // vídeos já são comprimidos: entram sem compressão (o Android lê direto)
            if (media != null) for (Map.Entry<String, byte[]> m : media.entrySet()) zw.add(m.getKey(), m.getValue(), false, 4);
            zw.finish();
        }
        if (!sawManifest) throw new IOException("Modelo do APK sem AndroidManifest.xml");
    }

    /**
     * Assina com apksig (esquema v2), como o apksigner do Android SDK.
     * Os jogos pedem Android 7+ (minSdk 24), que só precisa do esquema v2.
     */
    public static void sign(File unsigned, File signed, PrivateKey key, X509Certificate cert) throws Exception {
        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("FORJA", key, Collections.singletonList(cert)).build();
        new ApkSigner.Builder(Collections.singletonList(sc))
            .setInputApk(unsigned)
            .setOutputApk(signed)
            .setMinSdkVersion(24)
            .setV1SigningEnabled(false)
            .setV2SigningEnabled(true)
            .setV3SigningEnabled(false)
            .build()
            .sign();
    }

    public static boolean validPackage(String id) {
        if (id == null || id.length() > 100) return false;
        if (id.equals("com.forja.app") || id.equals(TEMPLATE_PACKAGE)) return false; // o próprio app / o modelo
        if (!id.matches("^[a-z][a-z0-9_]*(\\.[a-z][a-z0-9_]*){1,7}$")) return false;
        for (String part : id.split("\\.")) if (JAVA_WORDS.contains(part)) return false;
        return true;
    }

    private static final java.util.Set<String> JAVA_WORDS = new java.util.HashSet<>(java.util.Arrays.asList(
        "abstract", "assert", "boolean", "break", "byte", "case", "catch", "char", "class", "const", "continue",
        "default", "do", "double", "else", "enum", "extends", "final", "finally", "float", "for", "goto", "if",
        "implements", "import", "instanceof", "int", "interface", "long", "native", "new", "package", "private",
        "protected", "public", "return", "short", "static", "strictfp", "super", "switch", "synchronized", "this",
        "throw", "throws", "transient", "try", "void", "volatile", "while", "true", "false", "null"));

    /** Largura de um PNG (cabeçalho IHDR). */
    static int pngWidth(byte[] png) {
        if (png.length < 24 || (png[1] != 'P' || png[2] != 'N' || png[3] != 'G')) return 192;
        return ((png[16] & 0xff) << 24) | ((png[17] & 0xff) << 16) | ((png[18] & 0xff) << 8) | (png[19] & 0xff);
    }

    static byte[] readAll(InputStream in) throws IOException {
        try (InputStream is = in) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            return bo.toByteArray();
        }
    }

    static byte[] utf8(String s) { return s.getBytes(StandardCharsets.UTF_8); }
}
