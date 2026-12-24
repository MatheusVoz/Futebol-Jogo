package com.retrobox.arcade;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.database.Cursor;
import android.hardware.input.InputManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Tela inicial (biblioteca em HTML num WebView) + ponte com o Java. */
public final class MainActivity extends Activity implements InputManager.InputDeviceListener {
    private static final int REQ_IMPORT = 41;
    private static final String HOST = "https://rb.app/";

    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private Pad pad;
    private volatile boolean rawMode;
    private int navMask;
    private SharedPreferences cfg;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
        cfg = getSharedPreferences("cfg", Context.MODE_PRIVATE);
        pad = new Pad(this);
        pad.stickAsDpad = true;
        getWindow().setStatusBarColor(0xff0b0820);
        getWindow().setNavigationBarColor(0xff0b0820);

        web = new WebView(this);
        web.setBackgroundColor(0xff0b0820);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return serve(r.getUrl());
            }
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(HOST)) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl(HOST + "index.html");
        ((InputManager) getSystemService(Context.INPUT_SERVICE)).registerInputDeviceListener(this, ui);
    }

    // ------------------------------------------------------------------ arquivos do site
    private WebResourceResponse serve(Uri u) {
        String url = u.toString();
        if (!url.startsWith(HOST)) return null;
        String path = u.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        path = path.substring(1);
        if (path.contains("..")) return null;
        try {
            InputStream in;
            if (path.startsWith("capa/")) {
                File f = new File(new File(getFilesDir(), "capas"), path.substring(5));
                if (!f.isFile()) return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), null);
                in = new FileInputStream(f);
            } else {
                in = getAssets().open("web/" + path);
            }
            WebResourceResponse r = new WebResourceResponse(mime(path), "utf-8", in);
            HashMap<String, String> h = new HashMap<String, String>();
            h.put("Cache-Control", "no-cache");
            r.setResponseHeaders(h);
            return r;
        } catch (IOException e) {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<String, String>(), null);
        }
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private void js(final String code) {
        ui.post(new Runnable() { public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    private static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    private File gamesDir() { File d = new File(getFilesDir(), "jogos"); d.mkdirs(); return d; }

    @Override protected void onResume() {
        super.onResume();
        pad.load(this);
        pad.stickAsDpad = true;
        js("window.RB&&RB.refresh&&RB.refresh()");
    }

    @Override protected void onDestroy() {
        super.onDestroy();
        try { ((InputManager) getSystemService(Context.INPUT_SERVICE)).unregisterInputDeviceListener(this); } catch (Throwable ignored) { }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.RB&&RB.back?RB.back():false", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    // ------------------------------------------------------------------ controle no menu
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        InputDevice d = e.getDevice();
        if (Pad.isPhysical(d) && !Pad.isSystemKey(e.getKeyCode())) {
            if (rawMode) {
                if (e.getRepeatCount() == 0 && (e.getAction() == KeyEvent.ACTION_DOWN || e.getAction() == KeyEvent.ACTION_UP)) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("t", "k"); o.put("code", e.getKeyCode()); o.put("name", Pad.keyName(e.getKeyCode()));
                        o.put("down", e.getAction() == KeyEvent.ACTION_DOWN);
                        o.put("dev", d.getName()); o.put("gp", Pad.isGameController(d));
                        js("RB.raw(" + o + ")");
                    } catch (Exception ignored) { }
                }
                return true;
            }
            // "voltar" de um controle: volta no menu
            if (e.getKeyCode() == KeyEvent.KEYCODE_BACK && Pad.isGameController(d)) {
                if (e.getAction() == KeyEvent.ACTION_UP) onBackPressed();
                return true;
            }
            if (pad.onKey(e)) { navUpdate(); return true; }
        }
        return super.dispatchKeyEvent(e);
    }

    private final HashMap<String, Boolean> axisOn = new HashMap<String, Boolean>();
    private final HashMap<String, Float> axisRest = new HashMap<String, Float>();

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        InputDevice d = e.getDevice();
        if (d != null && !d.isVirtual() && (e.getSource() & InputDevice.SOURCE_CLASS_JOYSTICK) != 0
                && e.getAction() == MotionEvent.ACTION_MOVE) {
            if (rawMode) {
                for (InputDevice.MotionRange r : d.getMotionRanges()) {
                    if ((r.getSource() & InputDevice.SOURCE_CLASS_JOYSTICK) == 0) continue;
                    int ax = r.getAxis();
                    float v = e.getAxisValue(ax);
                    String key = d.getId() + ":" + ax;
                    if (!axisRest.containsKey(key)) axisRest.put(key, Math.abs(v) > 0.8f ? v : 0f);
                    float rest = axisRest.get(key);
                    float delta = v - rest;
                    boolean on = Math.abs(delta) > 0.6f;
                    Boolean was = axisOn.get(key);
                    if (was == null || was != on) {
                        axisOn.put(key, on);
                        if (on || was != null) {
                            try {
                                JSONObject o = new JSONObject();
                                o.put("t", "a"); o.put("axis", ax); o.put("name", Pad.axisName(ax));
                                o.put("dir", delta > 0 ? "+" : "-"); o.put("down", on); o.put("v", Math.round(v * 100) / 100.0);
                                o.put("dev", d.getName()); o.put("gp", true);
                                js("RB.raw(" + o + ")");
                            } catch (Exception ignored) { }
                        }
                    }
                }
                return true;
            }
            if (pad.onMotion(e)) { navUpdate(); return true; }
        }
        return super.dispatchGenericMotionEvent(e);
    }

    private static final int NAV_DIRS = (1 << Pad.UP) | (1 << Pad.DOWN) | (1 << Pad.LEFT) | (1 << Pad.RIGHT);
    private final Runnable repeat = new Runnable() {
        public void run() {
            int m = pad.mask() & NAV_DIRS;
            if (m == 0) return;
            sendNav(m);
            ui.postDelayed(this, 110);
        }
    };

    private void navUpdate() {
        int m = pad.mask();
        boolean menu = pad.takeMenu();
        int pressed = m & ~navMask;
        navMask = m;
        if (menu) js("RB.nav('menu')");
        if (pressed == 0) return;
        if ((pressed & NAV_DIRS) != 0) {
            sendNav(pressed & NAV_DIRS);
            ui.removeCallbacks(repeat);
            ui.postDelayed(repeat, 380);
        }
        if ((pressed & (1 << Pad.B)) != 0) js("RB.nav('ok')");        // botão de baixo
        if ((pressed & (1 << Pad.START)) != 0) js("RB.nav('ok')");
        if ((pressed & (1 << Pad.A)) != 0) js("RB.nav('back')");      // botão da direita
        if ((pressed & (1 << Pad.Y)) != 0) js("RB.nav('opt')");
        if ((pressed & (1 << Pad.X)) != 0) js("RB.nav('fav')");
        if ((pressed & (1 << Pad.L)) != 0) js("RB.nav('prevtab')");
        if ((pressed & (1 << Pad.R)) != 0) js("RB.nav('nexttab')");
        if ((pressed & (1 << Pad.SELECT)) != 0) js("RB.nav('opt')");
    }

    private void sendNav(int m) {
        if ((m & (1 << Pad.UP)) != 0) js("RB.nav('up')");
        else if ((m & (1 << Pad.DOWN)) != 0) js("RB.nav('down')");
        if ((m & (1 << Pad.LEFT)) != 0) js("RB.nav('left')");
        else if ((m & (1 << Pad.RIGHT)) != 0) js("RB.nav('right')");
    }

    @Override public void onInputDeviceAdded(int id) {
        InputDevice d = InputDevice.getDevice(id);
        if (Pad.isGameController(d)) js("RB.padConnected(" + q(d.getName()) + ",true)");
    }
    @Override public void onInputDeviceRemoved(int id) { pad.clear(); navMask = 0; js("RB.padConnected('',false)"); }
    @Override public void onInputDeviceChanged(int id) { }

    // ------------------------------------------------------------------ importar jogos
    private void openPicker() {
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("*/*");
        i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(i, REQ_IMPORT); return; } catch (ActivityNotFoundException ignored) { }
        Intent g = new Intent(Intent.ACTION_GET_CONTENT);
        g.addCategory(Intent.CATEGORY_OPENABLE);
        g.setType("*/*");
        g.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
        try { startActivityForResult(Intent.createChooser(g, "Escolha os jogos"), REQ_IMPORT); }
        catch (ActivityNotFoundException e) { js("RB.toast('Nenhum gerenciador de arquivos encontrado')"); }
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_IMPORT) return;
        if (res != RESULT_OK || data == null) { js("RB.importDone([],[])"); return; }
        final ArrayList<Uri> uris = new ArrayList<Uri>();
        ClipData cd = data.getClipData();
        if (cd != null) for (int i = 0; i < cd.getItemCount(); i++) uris.add(cd.getItemAt(i).getUri());
        else if (data.getData() != null) uris.add(data.getData());
        new Thread(new Runnable() { public void run() { importAll(uris); } }, "importar").start();
    }

    private String displayName(Uri u) {
        String n = null;
        try {
            Cursor c = getContentResolver().query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null);
            if (c != null) { try { if (c.moveToFirst()) n = c.getString(0); } finally { c.close(); } }
        } catch (Exception ignored) { }
        if (n == null) { n = u.getLastPathSegment(); if (n == null) n = "jogo"; int k = n.lastIndexOf('/'); if (k >= 0) n = n.substring(k + 1); }
        return n.replaceAll("[\\\\/:*?\"<>|]", "_");
    }

    private void importAll(ArrayList<Uri> uris) {
        JSONArray ok = new JSONArray(), bad = new JSONArray();
        int i = 0;
        for (Uri u : uris) {
            i++;
            String name = displayName(u);
            js("RB.importProgress(" + i + "," + uris.size() + "," + q(name) + ")");
            String low = name.toLowerCase(Locale.ROOT);
            try {
                if (low.endsWith(".7z") || low.endsWith(".rar")) {
                    bad.put(name + ": arquivo .7z/.rar — descompacte antes (ex.: app ZArchiver)");
                    continue;
                }
                InputStream in = getContentResolver().openInputStream(u);
                if (in == null) throw new IOException("não abriu");
                try {
                    if (low.endsWith(".zip")) {
                        int n = unzipGames(in, ok);
                        if (n == 0) bad.put(name + ": o .zip não tem nenhum jogo reconhecido");
                    } else if (Cores.forFile(name) != null || low.endsWith(".bin") || low.endsWith(".iso")) {
                        copyTo(in, new File(gamesDir(), name));
                        ok.put(name);
                    } else {
                        bad.put(name + ": formato não reconhecido");
                    }
                } finally { in.close(); }
            } catch (Exception e) {
                bad.put(name + ": " + e.getMessage());
            }
        }
        js("RB.importDone(" + ok + "," + bad + ")");
    }

    private int unzipGames(InputStream raw, JSONArray ok) throws IOException {
        ZipInputStream z = new ZipInputStream(new BufferedInputStream(raw, 65536));
        ZipEntry e;
        int n = 0;
        while ((e = z.getNextEntry()) != null) {
            if (e.isDirectory()) continue;
            String name = e.getName();
            int k = name.lastIndexOf('/');
            if (k >= 0) name = name.substring(k + 1);
            name = name.replaceAll("[\\\\:*?\"<>|]", "_");
            String low = name.toLowerCase(Locale.ROOT);
            if (Cores.forFile(name) == null && !low.endsWith(".bin") && !low.endsWith(".iso")) continue;
            copyTo(z, new File(gamesDir(), name));
            ok.put(name);
            n++;
        }
        return n;
    }

    private static void copyTo(InputStream in, File out) throws IOException {
        File tmp = new File(out.getPath() + ".part");
        OutputStream o = new FileOutputStream(tmp);
        try {
            byte[] b = new byte[1 << 17]; int n;
            while ((n = in.read(b)) > 0) o.write(b, 0, n);
        } catch (IOException e) {
            o.close(); tmp.delete();
            if (String.valueOf(e.getMessage()).contains("ENOSPC")) throw new IOException("sem espaço no celular");
            throw e;
        }
        o.close();
        if (out.exists()) out.delete();
        if (!tmp.renameTo(out)) throw new IOException("não consegui salvar");
    }

    // ------------------------------------------------------------------ lista de jogos
    private JSONArray listGames() {
        JSONArray a = new JSONArray();
        File[] files = gamesDir().listFiles();
        if (files == null) return a;
        // .bin usados por algum .cue não aparecem sozinhos
        HashSet<String> usedBins = new HashSet<String>();
        for (File f : files) {
            if (!f.getName().toLowerCase(Locale.ROOT).endsWith(".cue")) continue;
            try {
                String txt = new String(GameActivity.readAll(new FileInputStream(f)), "UTF-8");
                for (String line : txt.split("\n")) {
                    int s = line.indexOf('"'), e = line.lastIndexOf('"');
                    if (line.trim().toUpperCase(Locale.ROOT).startsWith("FILE") && s >= 0 && e > s) usedBins.add(line.substring(s + 1, e).toLowerCase(Locale.ROOT));
                }
            } catch (Exception ignored) { }
        }
        File capas = new File(getFilesDir(), "capas"), est = new File(getFilesDir(), "estados");
        for (File f : files) {
            String n = f.getName();
            if (n.endsWith(".part")) continue;
            String low = n.toLowerCase(Locale.ROOT);
            if (usedBins.contains(low)) continue;
            Cores.Sys s = Cores.forFile(n);
            if (s == null) continue;
            try {
                String sid = n.replaceAll("[^a-zA-Z0-9._-]", "_");
                JSONObject o = new JSONObject();
                o.put("id", n);
                o.put("sys", s.id);
                o.put("size", f.length());
                o.put("mtime", f.lastModified());
                o.put("cover", new File(capas, sid + ".jpg").isFile() ? "capa/" + Uri.encode(sid) + ".jpg?t=" + new File(capas, sid + ".jpg").lastModified() : "");
                o.put("auto", new File(est, sid + ".auto.st").isFile());
                a.put(o);
            } catch (Exception ignored) { }
        }
        return a;
    }

    private void play(final String id, final boolean fresh) {
        final File rom = new File(gamesDir(), id);
        final Cores.Sys s = Cores.forFile(id);
        if (!rom.isFile() || s == null) { js("RB.toast('Jogo não encontrado')"); return; }
        if (!Retro.loaded) { js("RB.toast(" + q("Motor nativo não carregou: " + Retro.loadError) + ")"); return; }
        if (Cores.installed(this, s)) { launch(s, rom, id, fresh); return; }
        new Thread(new Runnable() { public void run() {
            try {
                js("RB.coreProgress(" + q(s.name) + ",0,'')");
                Cores.download(MainActivity.this, s, new Cores.Progress() {
                    public void update(int pct, String msg) { js("RB.coreProgress(" + q(s.name) + "," + pct + "," + q(msg) + ")"); }
                });
                js("RB.coreProgress(" + q(s.name) + ",100,'pronto')");
                ui.post(new Runnable() { public void run() { launch(s, rom, id, fresh); } });
            } catch (Exception e) {
                js("RB.coreError(" + q(e.getMessage()) + ")");
            }
        } }, "baixar-nucleo").start();
    }

    private void launch(Cores.Sys s, File rom, String id, boolean fresh) {
        if (fresh) new File(new File(getFilesDir(), "estados"), id.replaceAll("[^a-zA-Z0-9._-]", "_") + ".auto.st").delete();
        Intent i = new Intent(this, GameActivity.class);
        i.putExtra("sys", s.id);
        i.putExtra("rom", rom.getAbsolutePath());
        i.putExtra("id", id);
        i.putExtra("fresh", fresh);
        startActivity(i);
        overridePendingTransition(android.R.anim.fade_in, android.R.anim.fade_out);
    }

    // ------------------------------------------------------------------ ponte JS
    final class Bridge {
        @JavascriptInterface public String games() { return listGames().toString(); }

        @JavascriptInterface public String systems() {
            JSONArray a = new JSONArray();
            for (Cores.Sys s : Cores.SYSTEMS) {
                try {
                    JSONObject o = new JSONObject();
                    o.put("id", s.id); o.put("name", s.name); o.put("exts", s.exts);
                    o.put("installed", Cores.installed(MainActivity.this, s));
                    o.put("ok", !s.arm64Only || "arm64-v8a".equals(Cores.abi()));
                    a.put(o);
                } catch (Exception ignored) { }
            }
            return a.toString();
        }

        @JavascriptInterface public void importGames() { ui.post(new Runnable() { public void run() { openPicker(); } }); }

        @JavascriptInterface public boolean deleteGame(String id) {
            if (id == null || id.contains("/") || id.contains("..")) return false;
            String sid = id.replaceAll("[^a-zA-Z0-9._-]", "_");
            new File(new File(getFilesDir(), "capas"), sid + ".jpg").delete();
            File est = new File(getFilesDir(), "estados");
            new File(est, sid + ".auto.st").delete();
            new File(est, sid + ".1.st").delete();
            File f = new File(gamesDir(), id);
            // um .cue leva junto os .bin dele
            if (id.toLowerCase(Locale.ROOT).endsWith(".cue")) {
                try {
                    String txt = new String(GameActivity.readAll(new FileInputStream(f)), "UTF-8");
                    for (String line : txt.split("\n")) {
                        int s = line.indexOf('"'), e = line.lastIndexOf('"');
                        if (s >= 0 && e > s) { String bin = line.substring(s + 1, e); if (!bin.contains("/")) new File(gamesDir(), bin).delete(); }
                    }
                } catch (Exception ignored) { }
            }
            return f.delete();
        }

        @JavascriptInterface public void play(final String id, final boolean fresh) {
            ui.post(new Runnable() { public void run() { MainActivity.this.play(id, fresh); } });
        }

        /** Jogo que estava aberto quando o app fechou sozinho (ou ""). Limpa o aviso. */
        @JavascriptInterface public String crashed() {
            File f = new File(getFilesDir(), "jogando.txt");
            if (!f.isFile()) return "";
            String id = "";
            try { id = new String(GameActivity.readAll(new FileInputStream(f)), "UTF-8"); } catch (Exception ignored) { }
            f.delete();
            // o estado automático pode ter causado o problema
            new File(new File(getFilesDir(), "estados"), id.replaceAll("[^a-zA-Z0-9._-]", "_") + ".auto.st").delete();
            return id;
        }

        // controle
        @JavascriptInterface public String padMap() { return Pad.currentJson(MainActivity.this); }
        @JavascriptInterface public String padDefaults() { return Pad.defaultsJson(); }
        @JavascriptInterface public void setPadMap(String json) {
            getSharedPreferences("pad", Context.MODE_PRIVATE).edit().putString("map", json == null ? "" : json).commit();
            ui.post(new Runnable() { public void run() { pad.load(MainActivity.this); pad.stickAsDpad = true; } });
        }
        @JavascriptInterface public boolean stickAsDpad() { return getSharedPreferences("pad", Context.MODE_PRIVATE).getBoolean("stickAsDpad", true); }
        @JavascriptInterface public void setStickAsDpad(boolean b) { getSharedPreferences("pad", Context.MODE_PRIVATE).edit().putBoolean("stickAsDpad", b).commit(); }
        @JavascriptInterface public void padRaw(final boolean on) {
            ui.post(new Runnable() { public void run() {
                rawMode = on;
                axisOn.clear(); axisRest.clear();
                pad.clear(); navMask = 0;
            } });
        }
        @JavascriptInterface public String controllers() {
            JSONArray a = new JSONArray();
            for (int id : InputDevice.getDeviceIds()) {
                InputDevice d = InputDevice.getDevice(id);
                if (d == null || d.isVirtual()) continue;
                boolean gp = Pad.isGameController(d);
                int s = d.getSources();
                boolean kb = d.getKeyboardType() == InputDevice.KEYBOARD_TYPE_ALPHABETIC;
                if (!gp && !kb && (s & InputDevice.SOURCE_DPAD) != InputDevice.SOURCE_DPAD) continue;
                try {
                    JSONObject o = new JSONObject();
                    o.put("name", d.getName());
                    o.put("type", gp ? "controle" : kb ? "teclado" : "direcional");
                    o.put("vendor", d.getVendorId()); o.put("product", d.getProductId());
                    a.put(o);
                } catch (Exception ignored) { }
            }
            return a.toString();
        }

        // ajustes
        @JavascriptInterface public int getInt(String k, int def) { return cfg.getInt(k, def); }
        @JavascriptInterface public void setInt(String k, int v) { cfg.edit().putInt(k, v).apply(); }
        @JavascriptInterface public boolean getBool(String k, boolean def) { return cfg.getBoolean(k, def); }
        @JavascriptInterface public void setBool(String k, boolean v) { cfg.edit().putBoolean(k, v).apply(); }

        @JavascriptInterface public String storage() {
            long games = 0, cores = 0;
            File[] g = gamesDir().listFiles();
            if (g != null) for (File f : g) games += f.length();
            File cd = new File(getFilesDir(), "cores/" + Cores.abi());
            File[] c = cd.listFiles();
            if (c != null) for (File f : c) cores += f.length();
            return "{\"games\":" + games + ",\"cores\":" + cores + ",\"free\":" + getFilesDir().getUsableSpace() + "}";
        }
        @JavascriptInterface public void deleteCores() {
            File[] c = new File(getFilesDir(), "cores/" + Cores.abi()).listFiles();
            if (c != null) for (File f : c) f.delete();
        }
        @JavascriptInterface public String version() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception e) { return "?"; }
        }
        @JavascriptInterface public String abi() { return Cores.abi(); }
    }
}
