package com.forja.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Rect;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.Base64;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.Manifest;
import android.content.pm.PackageManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import com.forja.app.apk.ApkBuilder;
import com.forja.app.apk.SigningKey;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Forja — criador de jogos sem programação.
 * O editor é uma página web (assets/www) dentro de um WebView. Esta atividade
 * dá ao editor o que só o Android faz: guardar os projetos, salvar e
 * compartilhar arquivos, gerar o APK do jogo, instalar e vibrar.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int REQ_FILE_CHOOSER = 11;
    private static final int REQ_SAVE = 12;
    private static final int REQ_INSTALL_PERMISSION = 13;
    private static final int REQ_MIC = 14;
    private PermissionRequest pendingMic;

    private WebView web;
    private FrameLayout root;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private ValueCallback<Uri[]> fileCallback;
    private boolean immersive = false;
    private WindowInsets lastInsets;

    // operações aguardando uma tela do sistema
    private String saveCb; private File saveSrc;
    private String installCb; private File installFile;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            // desenha atrás das barras e aplica os recuos (barras, recorte da câmera, teclado) à mão
            w.setDecorFitsSystemWindows(false);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(15, 13, 22));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(15, 13, 22));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(false);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return serveAsset(req.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> {
                    boolean wantsMic = false;
                    for (String r : request.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) wantsMic = true;
                    if (!wantsMic || !HOST.equals(request.getOrigin().getHost())) { request.deny(); return; }
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                    } else {
                        if (pendingMic != null) pendingMic.deny();
                        pendingMic = request;
                        requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, REQ_MIC);
                    }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingMic == request) pendingMic = null;
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                String[] types = params.getAcceptTypes();
                String type = "*/*";
                if (types != null && types.length == 1 && types[0] != null && types[0].contains("/")) type = types[0];
                i.setType(type);
                if (types != null && types.length > 1) {
                    java.util.ArrayList<String> mimes = new java.util.ArrayList<>();
                    for (String t : types) if (t != null && t.contains("/")) mimes.add(t);
                    if (!mimes.isEmpty()) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
                }
                try {
                    startActivityForResult(Intent.createChooser(i, "Escolher arquivo"), REQ_FILE_CHOOSER);
                } catch (ActivityNotFoundException e) {
                    fileCallback = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "ForjaNative");
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                lastInsets = insets;
                applyInsets();
                return WindowInsets.CONSUMED;
            });
        }
        web.loadUrl("https://" + HOST + "/www/index.html");
    }

    /** Recuo do conteúdo para não ficar embaixo das barras, do recorte ou do teclado. */
    private void applyInsets() {
        if (Build.VERSION.SDK_INT < 30 || lastInsets == null) return;
        if (immersive) { root.setPadding(0, 0, 0, 0); return; }
        android.graphics.Insets b = lastInsets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
        android.graphics.Insets ime = lastInsets.getInsets(WindowInsets.Type.ime());
        root.setPadding(b.left, b.top, b.right, Math.max(b.bottom, ime.bottom));
    }

    // ------------------------------------------------------------------ arquivos do editor
    private static final Map<String, String> MIME = new HashMap<>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "application/javascript"); MIME.put("css", "text/css");
        MIME.put("png", "image/png"); MIME.put("jpg", "image/jpeg"); MIME.put("svg", "image/svg+xml");
        MIME.put("json", "application/json"); MIME.put("woff2", "font/woff2");
    }

    private WebResourceResponse serveAsset(Uri u) {
        if (!HOST.equals(u.getHost())) return null;
        String path = u.getPath();
        if (path == null || !path.startsWith("/www/") || path.contains("..")) return notFound();
        try {
            InputStream in = getAssets().open(path.substring(1));
            String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.US);
            String mime = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            WebResourceResponse r = new WebResourceResponse(mime, "UTF-8", in);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            r.setResponseHeaders(h);
            return r;
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "UTF-8", null);
        r.setStatusCodeAndReasonPhrase(404, "Not Found");
        return r;
    }

    // ------------------------------------------------------------------ respostas ao JS
    private void callback(String id, boolean ok, String data) {
        final String js = "window.__forjaCb&&window.__forjaCb(" + JSONObject.quote(id) + "," + ok + "," + JSONObject.quote(data == null ? "" : data) + ")";
        ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    private void progress(String id, int pct, String msg) {
        final String js = "window.__forjaProgress&&window.__forjaProgress(" + JSONObject.quote(id) + "," + pct + "," + JSONObject.quote(msg) + ")";
        ui.post(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    private File projectsDir() {
        File d = new File(getFilesDir(), "projetos");
        if (!d.isDirectory()) d.mkdirs();
        return d;
    }

    private File exportDir() {
        File d = new File(getCacheDir(), "export");
        if (!d.isDirectory()) d.mkdirs();
        return d;
    }

    private static String safeId(String id) {
        if (id == null || !id.matches("[A-Za-z0-9_\\-]{1,80}")) throw new IllegalArgumentException("id inválido");
        return id;
    }

    private static String safeName(String name, String def) {
        String n = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
        if (n.isEmpty() || n.startsWith(".")) n = def;
        return n.length() > 80 ? n.substring(0, 80) : n;
    }

    /** O caminho veio do JS: só aceita arquivos da pasta de exportação. */
    private File exportedFile(String path) throws IOException {
        File f = new File(path).getCanonicalFile();
        if (!f.getPath().startsWith(exportDir().getCanonicalPath() + File.separator) || !f.isFile()) throw new IOException("Arquivo não encontrado");
        return f;
    }

    // ------------------------------------------------------------------ ponte
    public class Bridge {
        @JavascriptInterface
        public String storeList() {
            try {
                List<JSONObject> metas = new ArrayList<>();
                File[] files = projectsDir().listFiles();
                if (files != null) for (File f : files) {
                    if (!f.getName().endsWith(".meta.json")) continue;
                    try { metas.add(new JSONObject(readText(f))); } catch (Exception ignored) { }
                }
                Collections.sort(metas, (a, b) -> Long.compare(b.optLong("updatedAt"), a.optLong("updatedAt")));
                JSONArray arr = new JSONArray();
                for (JSONObject m : metas) arr.put(m);
                return arr.toString();
            } catch (Exception e) {
                return "[]";
            }
        }

        @JavascriptInterface
        public String storeLoad(String id) {
            try {
                File f = new File(projectsDir(), safeId(id) + ".json");
                return f.isFile() ? readText(f) : null;
            } catch (Exception e) {
                return null;
            }
        }

        /** Devolve "" se salvou, ou a mensagem de erro (exceções aqui derrubariam o app). */
        @JavascriptInterface
        public String storeSave(String id, String json, String meta) {
            try {
                String sid = safeId(id);
                writeAtomic(new File(projectsDir(), sid + ".json"), json.getBytes(StandardCharsets.UTF_8));
                writeAtomic(new File(projectsDir(), sid + ".meta.json"), meta.getBytes(StandardCharsets.UTF_8));
                return "";
            } catch (Throwable e) {
                return "sem espaço ou erro de gravação (" + e.getMessage() + ")";
            }
        }

        // ---- partes do projeto (imagens e vídeos guardados à parte: só regrava o que mudou)

        @JavascriptInterface
        public String partSave(String key, String data) {
            try {
                writeAtomic(new File(partsDir(), safeId(key) + ".part"), data.getBytes(StandardCharsets.UTF_8));
                return "";
            } catch (Throwable e) {
                return "sem espaço ou erro de gravação (" + e.getMessage() + ")";
            }
        }

        @JavascriptInterface
        public String partLoad(String key) {
            try {
                File f = new File(partsDir(), safeId(key) + ".part");
                return f.isFile() ? readText(f) : null;
            } catch (Throwable e) {
                return null;
            }
        }

        /** Apaga uma parte; com prefix=true apaga todas que começam com a chave. */
        @JavascriptInterface
        public void partDelete(String key, boolean prefix) {
            try {
                String k = safeId(key);
                if (!prefix) { new File(partsDir(), k + ".part").delete(); return; }
                File[] files = partsDir().listFiles();
                if (files != null) for (File f : files) if (f.getName().startsWith(k)) f.delete();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void storeDelete(String id) {
            try {
                String sid = safeId(id);
                new File(projectsDir(), sid + ".json").delete();
                new File(projectsDir(), sid + ".meta.json").delete();
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void saveFile(String cb, String name, String mime, String b64) {
            try {
                File f = new File(exportDir(), safeName(name, "arquivo"));
                writeAtomic(f, Base64.decode(b64, Base64.DEFAULT));
                ui.post(() -> askSave(cb, f, mime));
            } catch (Exception e) {
                callback(cb, false, "Não foi possível salvar: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void shareFile(String cb, String name, String mime, String b64) {
            try {
                File f = new File(exportDir(), safeName(name, "arquivo"));
                writeAtomic(f, Base64.decode(b64, Base64.DEFAULT));
                ui.post(() -> share(cb, f, mime));
            } catch (Exception e) {
                callback(cb, false, "Não foi possível compartilhar: " + e.getMessage());
            }
        }

        @JavascriptInterface
        public void buildApk(String cb, String infoJson, String gameJs, String iconB64) {
            new Thread(() -> doBuildApk(cb, infoJson, gameJs, iconB64), "forja-apk").start();
        }

        @JavascriptInterface
        public void installApk(String cb, String path) {
            try {
                File f = exportedFile(path);
                ui.post(() -> install(cb, f));
            } catch (Exception e) {
                callback(cb, false, e.getMessage());
            }
        }

        @JavascriptInterface
        public void saveApk(String cb, String path, String name) {
            try {
                File src = exportedFile(path);
                File f = new File(exportDir(), safeName(name, "jogo.apk"));
                if (!f.equals(src)) copy(src, f);
                ui.post(() -> askSave(cb, f, "application/vnd.android.package-archive"));
            } catch (Exception e) {
                callback(cb, false, e.getMessage());
            }
        }

        @JavascriptInterface
        public void shareApk(String cb, String path, String name) {
            try {
                File src = exportedFile(path);
                File f = new File(exportDir(), safeName(name, "jogo.apk"));
                if (!f.equals(src)) copy(src, f);
                ui.post(() -> share(cb, f, "application/vnd.android.package-archive"));
            } catch (Exception e) {
                callback(cb, false, e.getMessage());
            }
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                int d = Math.max(1, Math.min(ms, 2000));
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
                else v.vibrate(d);
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void exit() { ui.post(() -> finish()); }

        @JavascriptInterface
        public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
            catch (Exception e) { return "?"; }
        }

        /** Durante o teste do jogo: trava a orientação e esconde as barras do sistema. */
        @JavascriptInterface
        public void setOrientation(String o) {
            ui.post(() -> {
                if ("landscape".equals(o)) { setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE); setFullscreenMode(true); }
                else if ("portrait".equals(o)) { setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT); setFullscreenMode(true); }
                else { setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_USER); setFullscreenMode(false); }
            });
        }
    }

    // ------------------------------------------------------------------ gerar APK
    private File partsDir() { File d = new File(projectsDir(), "parts"); if (!d.isDirectory()) d.mkdirs(); return d; }

    /** Tira o vídeo (base64 dentro do JSON da parte salva) e devolve os bytes do arquivo. */
    private byte[] videoFromPart(String key) throws IOException {
        File f = new File(partsDir(), safeId(key) + ".part");
        byte[] all = readAll(new FileInputStream(f));
        byte[] mark = "\"video\":\"data:".getBytes(StandardCharsets.US_ASCII);
        int at = indexOf(all, mark, 0);
        if (at < 0) throw new IOException("vídeo não encontrado no projeto");
        int comma = at + mark.length;
        while (comma < all.length && all[comma] != ',') comma++;
        int start = comma + 1, end = start;
        while (end < all.length && all[end] != '"') end++;
        return Base64.decode(all, start, end - start, Base64.DEFAULT);
    }

    private static int indexOf(byte[] a, byte[] m, int from) {
        outer:
        for (int i = from; i <= a.length - m.length; i++) {
            for (int k = 0; k < m.length; k++) if (a[i + k] != m[k]) continue outer;
            return i;
        }
        return -1;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try (InputStream is = in) {
            java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream(1 << 20);
            byte[] buf = new byte[1 << 16];
            int n;
            while ((n = is.read(buf)) > 0) bo.write(buf, 0, n);
            return bo.toByteArray();
        }
    }

    private void doBuildApk(String cb, String infoJson, String gameJs, String iconB64) {
        File tpl = new File(getCacheDir(), "player-template.apk");
        File unsigned = new File(getCacheDir(), "jogo-sem-assinatura.apk");
        try {
            JSONObject j = new JSONObject(infoJson);
            ApkBuilder.Info info = new ApkBuilder.Info();
            info.name = j.optString("name", "Jogo");
            info.packageId = j.optString("packageId", "com.forja.jogo");
            info.versionName = j.optString("versionName", "1.0");
            info.versionCode = j.optInt("versionCode", 1);
            info.portrait = "portrait".equals(j.optString("orientation"));
            String file = safeName(j.optString("file", "jogo"), "jogo");
            progress(cb, 4, "Preparando o modelo");
            try (InputStream in = getAssets().open("player-template.apk")) { copy(in, tpl); }
            byte[] icon = iconB64 == null || iconB64.isEmpty() ? null : Base64.decode(iconB64, Base64.DEFAULT);
            String ad = j.optString("adaptiveIcon", "");
            byte[] adaptive = ad.isEmpty() ? null : Base64.decode(ad, Base64.DEFAULT);
            // vídeos: arquivos de verdade dentro do APK (lidos do projeto salvo, sem passar pela página)
            java.util.LinkedHashMap<String, byte[]> media = new java.util.LinkedHashMap<>();
            JSONArray ms = j.optJSONArray("media");
            if (ms != null) for (int k = 0; k < ms.length(); k++) {
                JSONObject m = ms.getJSONObject(k);
                String name = m.optString("name");
                if (!name.matches("media/[A-Za-z0-9_\\-]{1,80}\\.(mp4|webm|mov)")) continue;
                progress(cb, 5, "Juntando os vídeos");
                media.put("assets/www/" + name, videoFromPart(m.optString("part")));
            }
            ApkBuilder.assemble(tpl, info, gameJs.getBytes(StandardCharsets.UTF_8), media, icon, adaptive,
                MainActivity::scalePng, unsigned, (pct, msg) -> progress(cb, pct, msg));
            progress(cb, 65, "Preparando a assinatura");
            SigningKey key = SigningKey.loadOrCreate(new File(getFilesDir(), "assinatura"));
            progress(cb, 75, "Assinando o APK");
            File[] olds = exportDir().listFiles();
            if (olds != null) for (File old : olds) if (old.getName().endsWith(".apk")) old.delete();
            File out = new File(exportDir(), file + "-" + safeName(info.versionName, "1.0") + ".apk");
            ApkBuilder.sign(unsigned, out, key.key, key.cert);
            progress(cb, 100, "Pronto");
            JSONObject res = new JSONObject();
            res.put("path", out.getAbsolutePath());
            res.put("size", out.length());
            callback(cb, true, res.toString());
        } catch (Throwable e) {
            String m = e.getMessage();
            callback(cb, false, "Erro ao gerar o APK: " + (m == null ? e.getClass().getSimpleName() : m));
        } finally {
            tpl.delete();
            unsigned.delete();
        }
    }

    /** Redimensiona o ícone com filtro (fica liso nos tamanhos pequenos). */
    static byte[] scalePng(byte[] png, int size) {
        Bitmap src = BitmapFactory.decodeByteArray(png, 0, png.length);
        if (src == null) throw new IllegalArgumentException("Ícone inválido");
        Bitmap dst = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(dst);
        Paint p = new Paint(Paint.FILTER_BITMAP_FLAG | Paint.ANTI_ALIAS_FLAG);
        c.drawBitmap(src, new Rect(0, 0, src.getWidth(), src.getHeight()), new Rect(0, 0, size, size), p);
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        dst.compress(Bitmap.CompressFormat.PNG, 100, bo);
        src.recycle(); dst.recycle();
        return bo.toByteArray();
    }

    // ------------------------------------------------------------------ telas do sistema
    private Uri contentUri(File f) {
        return Uri.parse("content://" + ExportProvider.AUTHORITY + "/" + Uri.encode(f.getName()));
    }

    private void askSave(String cb, File f, String mime) {
        if (saveCb != null) callback(saveCb, false, "");
        saveCb = cb; saveSrc = f;
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(mime);
        i.putExtra(Intent.EXTRA_TITLE, f.getName());
        try {
            startActivityForResult(i, REQ_SAVE);
        } catch (ActivityNotFoundException e) {
            saveCb = null;
            callback(cb, false, "Este aparelho não tem um app de arquivos para salvar.");
        }
    }

    private void share(String cb, File f, String mime) {
        Uri u = contentUri(f);
        Intent i = new Intent(Intent.ACTION_SEND);
        i.setType(mime);
        i.putExtra(Intent.EXTRA_STREAM, u);
        i.putExtra(Intent.EXTRA_SUBJECT, f.getName());
        i.setClipData(ClipData.newRawUri(f.getName(), u));
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(Intent.createChooser(i, "Compartilhar " + f.getName()));
            callback(cb, true, "{\"shared\":true}");
        } catch (ActivityNotFoundException e) {
            callback(cb, false, "Nenhum app para compartilhar.");
        }
    }

    private void install(String cb, File f) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            installCb = cb; installFile = f;
            try {
                startActivityForResult(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getPackageName())), REQ_INSTALL_PERMISSION);
            } catch (ActivityNotFoundException e) {
                installCb = null;
                callback(cb, false, "Permita que a Forja instale apps nas configurações do Android.");
            }
            return;
        }
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(contentUri(f), "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        try {
            startActivity(i);
            callback(cb, true, "{\"started\":true}");
        } catch (ActivityNotFoundException e) {
            callback(cb, false, "O instalador do Android não abriu.");
        }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] results) {
        super.onRequestPermissionsResult(req, perms, results);
        if (req != REQ_MIC || pendingMic == null) return;
        PermissionRequest r = pendingMic;
        pendingMic = null;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
        else r.deny();
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE_CHOOSER) {
            if (fileCallback != null) {
                Uri[] r = null;
                if (res == RESULT_OK && data != null) {
                    if (data.getClipData() != null) {
                        ClipData cd = data.getClipData();
                        r = new Uri[cd.getItemCount()];
                        for (int k = 0; k < r.length; k++) r[k] = cd.getItemAt(k).getUri();
                    } else if (data.getData() != null) r = new Uri[]{data.getData()};
                }
                fileCallback.onReceiveValue(r);
                fileCallback = null;
            }
        } else if (req == REQ_SAVE) {
            String cb = saveCb; File src = saveSrc;
            saveCb = null; saveSrc = null;
            if (cb == null) return;
            if (res != RESULT_OK || data == null || data.getData() == null) { callback(cb, false, ""); return; }
            final Uri dest = data.getData();
            new Thread(() -> {
                try (OutputStream o = getContentResolver().openOutputStream(dest, "w");
                     InputStream in = new FileInputStream(src)) {
                    if (o == null) throw new IOException("destino indisponível");
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                    callback(cb, true, "{\"saved\":true}");
                } catch (Exception e) {
                    callback(cb, false, "Não foi possível salvar: " + e.getMessage());
                }
            }).start();
        } else if (req == REQ_INSTALL_PERMISSION) {
            String cb = installCb; File f = installFile;
            installCb = null; installFile = null;
            if (cb == null) return;
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                callback(cb, false, "Para instalar, permita \"Instalar apps desconhecidos\" para a Forja.");
            } else install(cb, f);
        }
    }

    // ------------------------------------------------------------------ tela cheia
    @SuppressWarnings("deprecation")
    private void setFullscreenMode(boolean on) {
        immersive = on;
        Window w = getWindow();
        if (on) w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        else w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = w.getInsetsController();
            if (c != null) {
                if (on) {
                    c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                    c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                } else c.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            }
            applyInsets();
        } else {
            w.getDecorView().setSystemUiVisibility(on
                ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                  | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                : 0);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && immersive) setFullscreenMode(true);
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("window.__forjaBack ? window.__forjaBack() : 'exit'", value -> {
            if (value == null || !value.contains("handled")) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) {
            // o editor salva o projeto quando a página fica oculta
            web.evaluateJavascript("window.__forjaSave && window.__forjaSave()", null);
            web.onPause();
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }

    // ------------------------------------------------------------------ util
    static String readText(File f) throws IOException {
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream((int) Math.max(256, f.length()));
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            return new String(bo.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    static void writeAtomic(File f, byte[] b) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(b); o.getFD().sync(); }
        if (!tmp.renameTo(f)) { f.delete(); if (!tmp.renameTo(f)) throw new IOException("não foi possível gravar " + f.getName()); }
    }

    static void copy(File src, File dst) throws IOException {
        try (InputStream in = new FileInputStream(src)) { copy(in, dst); }
    }

    static void copy(InputStream in, File dst) throws IOException {
        try (OutputStream o = new FileOutputStream(dst)) {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
        }
    }
}
