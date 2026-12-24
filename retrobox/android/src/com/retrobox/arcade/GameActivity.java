package com.retrobox.arcade;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.DialogInterface;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.hardware.input.InputManager;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.SurfaceHolder;
import android.view.SurfaceView;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.zip.GZIPInputStream;
import java.util.zip.GZIPOutputStream;

/**
 * Tela do jogo. Roda num processo separado (":game"): cada jogo começa com um processo novo e,
 * ao sair, o processo termina — os núcleos libretro não gostam de ser abertos duas vezes.
 */
public final class GameActivity extends Activity implements SurfaceHolder.Callback, ControlsView.Listener,
        InputManager.InputDeviceListener {

    private Cores.Sys sys;
    private String romPath, gameId;
    private boolean fresh;
    private SurfaceView surface;
    private ControlsView controls;
    private TextView overlay;
    private Pad pad;
    private final Handler ui = new Handler(Looper.getMainLooper());

    private volatile boolean running = true, paused, ready, fast, menuOpen;
    private volatile int touchMask;
    private volatile float tlx, tly, trx, try_;
    private volatile int ptrX, ptrY; private volatile boolean ptrDown, ptrDirty;
    private volatile Runnable emuTask;
    private Thread emu;
    private int[] info = new int[10];
    private boolean touchHidden, userHidTouch;
    private SharedPreferences cfg;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        String sysId = getIntent().getStringExtra("sys");
        romPath = getIntent().getStringExtra("rom");
        gameId = getIntent().getStringExtra("id");
        fresh = getIntent().getBooleanExtra("fresh", false);
        sys = Cores.get(sysId);
        if (sys == null || romPath == null || !Retro.loaded) {
            Toast.makeText(this, Retro.loaded ? "Jogo inválido" : "Erro no motor nativo: " + Retro.loadError, Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        cfg = getSharedPreferences("cfg", Context.MODE_PRIVATE);
        setRequestedOrientation(sys.portrait ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);

        pad = new Pad(this);
        pad.stickAsDpad = !sys.analog && pad.stickAsDpad;

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(0xff000000);
        surface = new SurfaceView(this);
        surface.getHolder().addCallback(this);
        root.addView(surface, new FrameLayout.LayoutParams(-1, -1));
        float scale = cfg.getInt("touchScale", 100) / 100f, alpha = cfg.getInt("touchAlpha", 55) / 100f;
        controls = new ControlsView(this, sys.id, this, scale, alpha);
        root.addView(controls, new FrameLayout.LayoutParams(-1, -1));
        overlay = new TextView(this);
        overlay.setTextColor(0xffffffff);
        overlay.setTextSize(16);
        overlay.setGravity(Gravity.CENTER);
        overlay.setBackgroundColor(0xcc0b0820);
        overlay.setPadding(40, 40, 40, 40);
        overlay.setText("Abrindo " + sys.name + "…");
        root.addView(overlay, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        immersive();

        userHidTouch = !getSharedPreferences("game", Context.MODE_PRIVATE).getBoolean("touchOn", true);
        if (userHidTouch || anyControllerConnected()) setTouchHidden(true);
        ((InputManager) getSystemService(Context.INPUT_SERVICE)).registerInputDeviceListener(this, ui);

        writeFlag(gameId);
        emu = new Thread(new Runnable() { public void run() { emuLoop(); } }, "emulacao");
        emu.setPriority(Thread.MAX_PRIORITY);
        emu.start();
    }

    private void writeFlag(String id) {
        try { FileOutputStream o = new FileOutputStream(new File(getFilesDir(), "jogando.txt")); try { o.write(id.getBytes("UTF-8")); } finally { o.close(); } }
        catch (IOException ignored) { }
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }

    private File dir(String name) { File d = new File(getFilesDir(), name); d.mkdirs(); return d; }
    private String safeId() { return gameId.replaceAll("[^a-zA-Z0-9._-]", "_"); }
    private File stateFile(String slot) { return new File(dir("estados"), safeId() + "." + slot + ".st"); }
    private File sramFile() { return new File(dir("saves"), safeId() + ".srm"); }

    // ------------------------------------------------------------------ emulação
    private void emuLoop() {
        String err;
        try {
            File core = Cores.coreFile(this, sys);
            err = Retro.load(core.getAbsolutePath(), romPath, null, dir("bios").getAbsolutePath(),
                    dir("saves").getAbsolutePath(), Cores.options(sys.id));
        } catch (Throwable t) { err = String.valueOf(t.getMessage()); }
        if (err != null && !err.isEmpty()) { final String e = err; ui.post(new Runnable() { public void run() { fail(e); } }); return; }
        info = Retro.info();
        byte[] s = readFile(sramFile());
        if (s != null) try { Retro.setSram(s); } catch (Throwable ignored) { }
        if (!fresh) {
            File auto = stateFile("auto");
            if (auto.isFile()) {
                try { loadStateFrom(auto); } catch (Throwable t) { auto.delete(); }
            }
        }
        ui.post(new Runnable() { public void run() { onReady(); } });

        int rate = info[6] > 0 ? info[6] : 44100;
        int min = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_16BIT);
        int bufBytes = Math.max(min * 2, rate * 4 / 12);   // ~85 ms
        AudioTrack track = null;
        try {
            track = new AudioTrack(AudioManager.STREAM_MUSIC, rate, AudioFormat.CHANNEL_OUT_STEREO,
                    AudioFormat.ENCODING_PCM_16BIT, bufBytes, AudioTrack.MODE_STREAM);
            track.play();
        } catch (Throwable t) { track = null; }
        boolean mute = !cfg.getBoolean("sound", true);
        short[] abuf = new short[8192];
        double fps = info[5] > 0 ? info[5] / 1000.0 : 60.0;
        long frameNs = (long) (1e9 / fps);
        long next = System.nanoTime();
        long lastSram = System.currentTimeMillis();

        while (running) {
            Runnable task = emuTask;
            if (task != null) { emuTask = null; try { task.run(); } catch (Throwable ignored) { } synchronized (this) { notifyAll(); } }
            Retro.service();
            if (paused || menuOpen) {
                if (track != null && track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) track.pause();
                sleep(16);
                next = System.nanoTime();
                continue;
            }
            if (track != null && track.getPlayState() != AudioTrack.PLAYSTATE_PLAYING) { Retro.audioClear(); track.play(); }
            int m = touchMask | pad.mask();
            float lx = pad.lx != 0 || pad.ly != 0 ? pad.lx : tlx, ly = pad.lx != 0 || pad.ly != 0 ? pad.ly : tly;
            float rx = pad.rx != 0 || pad.ry != 0 ? pad.rx : trx, ry = pad.rx != 0 || pad.ry != 0 ? pad.ry : try_;
            Retro.input(m, (int) (lx * 32767), (int) (ly * 32767), (int) (rx * 32767), (int) (ry * 32767));
            if (ptrDirty) { ptrDirty = false; Retro.pointer(ptrX, ptrY, ptrDown); }

            int frames = fast ? 3 : 1;
            boolean quit = false;
            for (int f = 0; f < frames && !quit; f++) {
                if (Retro.run() == 1) quit = true;
                int n = Retro.audio(abuf);
                if (n > 0 && track != null && !mute && f == 0) track.write(abuf, 0, n);
            }
            if (quit) { running = false; break; }

            // ritmo: o áudio bloqueia quando o buffer está cheio; o relógio cuida do resto
            next += frameNs;
            long now = System.nanoTime();
            long wait = next - now;
            if (wait > 0) sleepNs(wait);
            else if (wait < -frameNs * 4) next = now;

            if (System.currentTimeMillis() - lastSram > 30000) { lastSram = System.currentTimeMillis(); saveSram(); }
        }
        // saída: salva tudo
        try { saveSram(); } catch (Throwable ignored) { }
        if (track != null) try { track.release(); } catch (Throwable ignored) { }
    }

    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { } }
    private static void sleepNs(long ns) {
        try { Thread.sleep(ns / 1000000L, (int) (ns % 1000000L)); } catch (InterruptedException ignored) { }
    }

    /** Executa na thread da emulação e espera terminar. */
    private void onEmu(Runnable r) {
        synchronized (this) {
            emuTask = r;
            long until = System.currentTimeMillis() + 5000;
            while (emuTask != null && running && System.currentTimeMillis() < until) {
                try { wait(100); } catch (InterruptedException ignored) { }
            }
        }
    }

    private void saveSram() {
        byte[] s = Retro.sram();
        if (s == null || s.length == 0) return;
        try { FileOutputStream o = new FileOutputStream(sramFile()); try { o.write(s); } finally { o.close(); } } catch (IOException ignored) { }
    }

    private void saveStateTo(File f) throws IOException {
        byte[] raw = Retro.saveState();
        if (raw == null) throw new IOException("este jogo não deixou salvar agora");
        File tmp = new File(f.getPath() + ".tmp");
        GZIPOutputStream gz = new GZIPOutputStream(new FileOutputStream(tmp), 65536);
        try { gz.write(raw); } finally { gz.close(); }
        if (!tmp.renameTo(f)) throw new IOException("não consegui gravar");
    }

    private void loadStateFrom(File f) throws IOException {
        InputStream in = new GZIPInputStream(new FileInputStream(f), 65536);
        byte[] raw;
        try { raw = readAll(in); } finally { in.close(); }
        if (!Retro.loadState(raw)) throw new IOException("estado incompatível");
    }

    private void saveCover() {
        try {
            int[] d = Retro.snapshot();
            if (d == null || d.length < 3 || d[0] <= 0 || d[1] <= 0) return;
            int w = d[0], h = d[1];
            Bitmap bm = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            bm.setPixels(d, 2, w, 0, 0, w, h);
            int tw = 400, th = Math.max(1, Math.round(tw * (float) h / w));
            Bitmap sc = Bitmap.createScaledBitmap(bm, tw, th, true);
            FileOutputStream o = new FileOutputStream(new File(dir("capas"), safeId() + ".jpg"));
            try { sc.compress(Bitmap.CompressFormat.JPEG, 85, o); } finally { o.close(); }
        } catch (Throwable ignored) { }
    }

    static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] b = new byte[65536]; int n;
        while ((n = in.read(b)) > 0) bo.write(b, 0, n);
        return bo.toByteArray();
    }

    private static byte[] readFile(File f) {
        if (!f.isFile()) return null;
        try { FileInputStream in = new FileInputStream(f); try { return readAll(in); } finally { in.close(); } }
        catch (IOException e) { return null; }
    }

    // ------------------------------------------------------------------ interface
    private void onReady() {
        ready = true;
        overlay.setVisibility(View.GONE);
        layoutGame();
        if (anyControllerConnected()) toast("Controle conectado: " + controllerName() + "  •  botão Menu/Start+Select abre o menu");
    }

    private void fail(String e) {
        running = false;
        new File(getFilesDir(), "jogando.txt").delete();
        new AlertDialog.Builder(this).setTitle("Não deu para abrir o jogo")
                .setMessage(e + "\n\nDicas: confira se o arquivo é do console certo e não está corrompido."
                        + ("3ds".equals(sys.id) ? " Jogos de 3DS precisam estar descriptografados (.3ds/.cci decrypted)." : "")
                        + ("psx".equals(sys.id) ? " Para PlayStation, importe o .cue junto com os .bin (ou use .chd/.pbp)." : ""))
                .setPositiveButton("Voltar", new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface d, int w) { exit(); }
                }).setCancelable(false).show();
    }

    /** Calcula onde o jogo aparece na tela (mantendo a proporção). */
    private void layoutGame() {
        int sw = surface.getWidth(), sh = surface.getHeight();
        if (sw <= 0 || sh <= 0 || info == null) return;
        int[] in = Retro.info();
        if (in != null) info = in;
        float aspect = info[4] > 0 ? info[4] / 10000f : (info[0] > 0 ? info[0] / (float) Math.max(1, info[1]) : 4f / 3f);
        int w = sw, h = (int) (sw / aspect);
        if (h > sh) { h = sh; w = (int) (sh * aspect); }
        int x = (sw - w) / 2;
        int y = sys.portrait ? 0 : (sh - h) / 2;
        if (sys.portrait && sh > h) {
            // em pé: o jogo fica em cima, mas um pouco abaixo da borda se sobrar espaço
            y = Math.min((int) (sh * 0.02f), sh - h);
        }
        Retro.viewport(x, y, w, h);
        controls.setGameRect(x, y, x + w, y + h);
    }

    @Override public void surfaceCreated(SurfaceHolder h) { }
    @Override public void surfaceChanged(SurfaceHolder h, int f, int w, int hh) {
        Retro.setSurface(h.getSurface());
        layoutGame();
    }
    @Override public void surfaceDestroyed(SurfaceHolder h) {
        Retro.setSurface(null);
        long until = System.currentTimeMillis() + 2000;
        while (emu != null && emu.isAlive() && Retro.surfacePending() && System.currentTimeMillis() < until) sleep(5);
    }

    @Override protected void onPause() {
        super.onPause();
        paused = true;
        if (ready && running) onEmu(new Runnable() { public void run() {
            saveSram();
            try { saveStateTo(stateFile("auto")); } catch (Throwable ignored) { }
        } });
        // em segundo plano o Android pode encerrar o jogo: isso não é um "fechou sozinho"
        new File(getFilesDir(), "jogando.txt").delete();
    }

    @Override protected void onResume() {
        super.onResume();
        paused = false;
        if (running && gameId != null) writeFlag(gameId);
        pad.load(this);
        pad.stickAsDpad = !sys.analog && pad.stickAsDpad;
        immersive();
    }

    @Override protected void onDestroy() {
        super.onDestroy();
        try { ((InputManager) getSystemService(Context.INPUT_SERVICE)).unregisterInputDeviceListener(this); } catch (Throwable ignored) { }
    }

    private void exit() {
        if (ready && running) {
            onEmu(new Runnable() { public void run() {
                saveCover();
                saveSram();
                try { saveStateTo(stateFile("auto")); } catch (Throwable ignored) { }
            } });
        }
        running = false;
        if (emu != null) try { emu.join(3000); } catch (InterruptedException ignored) { }
        new File(getFilesDir(), "jogando.txt").delete();
        finish();
        // processo próprio do jogo: encerra para o próximo jogo começar limpo
        ui.postDelayed(new Runnable() { public void run() { android.os.Process.killProcess(android.os.Process.myPid()); } }, 300);
    }

    // ------------------------------------------------------------------ menu de pausa
    private void showMenu() {
        if (menuOpen || !ready) return;
        menuOpen = true;
        pad.clear();
        final String[] items = {
            "Continuar",
            "Salvar estado",
            "Carregar estado",
            fast ? "Velocidade normal" : "Acelerar (3x)",
            touchHidden ? "Mostrar controles de toque" : "Esconder controles de toque",
            "Reiniciar o jogo",
            "Controle: " + (anyControllerConnected() ? controllerName() : "nenhum conectado"),
            "Sair (salva automaticamente)",
        };
        AlertDialog d = new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(sys.name)
                .setItems(items, new DialogInterface.OnClickListener() {
                    public void onClick(DialogInterface dlg, int which) { menuAction(which); }
                })
                .setOnDismissListener(new DialogInterface.OnDismissListener() {
                    public void onDismiss(DialogInterface dlg) { menuOpen = false; immersive(); }
                })
                .create();
        d.show();
    }

    private void menuAction(int which) {
        switch (which) {
            case 1:
                onEmu(new Runnable() { public void run() {
                    try { saveStateTo(stateFile("1")); toastUi("Estado salvo"); }
                    catch (Throwable t) { toastUi("Não salvou: " + t.getMessage()); }
                } });
                break;
            case 2:
                if (!stateFile("1").isFile()) { toast("Nenhum estado salvo ainda"); break; }
                onEmu(new Runnable() { public void run() {
                    try { loadStateFrom(stateFile("1")); toastUi("Estado carregado"); }
                    catch (Throwable t) { toastUi("Não carregou: " + t.getMessage()); }
                } });
                break;
            case 3: fast = !fast; toast(fast ? "Acelerado" : "Velocidade normal"); break;
            case 4:
                userHidTouch = !touchHidden;
                getSharedPreferences("game", Context.MODE_PRIVATE).edit().putBoolean("touchOn", !userHidTouch).apply();
                setTouchHidden(!touchHidden);
                break;
            case 5: onEmu(new Runnable() { public void run() { Retro.reset(); } }); break;
            case 6: toast(anyControllerConnected() ? "Configure os botões em Ajustes > Controle, na tela inicial" : "Conecte um controle USB ou Bluetooth"); break;
            case 7: exit(); break;
        }
    }

    private void toast(String s) { Toast.makeText(this, s, Toast.LENGTH_SHORT).show(); }
    private void toastUi(final String s) { ui.post(new Runnable() { public void run() { toast(s); } }); }

    @Override public void onBackPressed() { showMenu(); }

    // ------------------------------------------------------------------ controles físicos
    private long lastStartSelect;

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        if (menuOpen) return super.dispatchKeyEvent(e);
        InputDevice d = e.getDevice();
        if (Pad.isPhysical(d) && pad.onKey(e)) {
            usingController();
            if (pad.takeMenu()) { showMenu(); return true; }
            // Start + Select juntos = menu
            int m = pad.mask();
            if ((m & (1 << Pad.START)) != 0 && (m & (1 << Pad.SELECT)) != 0 && System.currentTimeMillis() - lastStartSelect > 800) {
                lastStartSelect = System.currentTimeMillis();
                pad.clear();
                showMenu();
            }
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @Override public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (!menuOpen && pad.onMotion(e)) {
            if (pad.takeMenu()) showMenu();
            if (pad.mask() != 0 || pad.lx != 0 || pad.ly != 0) usingController();
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    private void usingController() { if (!touchHidden) setTouchHidden(true); }

    private void setTouchHidden(boolean h) {
        touchHidden = h;
        controls.setAlpha(h ? 0f : 1f);
        if (h) { touchMask = 0; tlx = tly = trx = try_ = 0; }
    }

    static boolean anyControllerConnected() {
        for (int id : InputDevice.getDeviceIds()) if (Pad.isGameController(InputDevice.getDevice(id))) return true;
        return false;
    }

    static String controllerName() {
        for (int id : InputDevice.getDeviceIds()) {
            InputDevice d = InputDevice.getDevice(id);
            if (Pad.isGameController(d)) return d.getName();
        }
        return "";
    }

    @Override public void onInputDeviceAdded(int id) {
        InputDevice d = InputDevice.getDevice(id);
        if (Pad.isGameController(d)) { toast("Controle conectado: " + d.getName()); setTouchHidden(true); }
    }
    @Override public void onInputDeviceRemoved(int id) {
        pad.clear();
        if (!anyControllerConnected()) { toast("Controle desconectado"); if (!userHidTouch) setTouchHidden(false); }
    }
    @Override public void onInputDeviceChanged(int id) { }

    // ------------------------------------------------------------------ toque
    @Override public void onTouchInput(int mask, float lx, float ly, float rx, float ry) {
        if (touchHidden) {
            // tocou na tela com os controles escondidos: mostra de novo (se o usuário não escondeu de propósito)
            if (!userHidTouch && mask != 0) setTouchHidden(false); else return;
        }
        touchMask = mask; tlx = lx; tly = ly; trx = rx; try_ = ry;
    }

    @Override public void onMenu() { showMenu(); }

    @Override public void onPointer(float nx, float ny, boolean down) {
        ptrX = Math.round((nx * 2f - 1f) * 0x7fff);
        ptrY = Math.round((ny * 2f - 1f) * 0x7fff);
        ptrDown = down;
        ptrDirty = true;
    }
}
