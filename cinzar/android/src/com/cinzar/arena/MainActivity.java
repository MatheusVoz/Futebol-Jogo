package com.cinzar.arena;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.graphics.Color;
import android.hardware.input.InputManager;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.util.Locale;

/**
 * Fúria de Cinzar.
 * Atividade única: um WebView em tela cheia (paisagem, imersivo) que carrega o
 * jogo empacotado em assets/ (index.html + game.js). Funciona 100% offline.
 */
public class MainActivity extends Activity {
    private WebView web;
    private WindowInsets lastInsets;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        Window w = getWindow();
        w.setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        // telas de 90/120 Hz: pede 60 para o celular não gastar força à toa nem esquentar
        WindowManager.LayoutParams hz = w.getAttributes();
        hz.preferredRefreshRate = 60f;
        w.setAttributes(hz);
        if (Build.VERSION.SDK_INT >= 30) w.setDecorFitsSystemWindows(false);
        if (Build.VERSION.SDK_INT >= 28) {
            // ocupa também a faixa da câmera frontal: sem tarja preta na lateral
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30 ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }

        web = new WebView(this);
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
        web.setBackgroundColor(Color.rgb(18, 21, 28));
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // localStorage = sistema de salvamento
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) { pushSafeArea(); if (hasPad()) js("conn(1)"); }

            /** Faltou memória no celular: reabre o jogo em vez de fechar o app. */
            @Override
            public boolean onRenderProcessGone(WebView view, android.webkit.RenderProcessGoneDetail d) {
                if (web != null) { web.destroy(); web = null; }
                recreate();
                return true;
            }
        });
        getWindow().getDecorView().setOnApplyWindowInsetsListener((v, insets) -> {
            lastInsets = insets;
            pushSafeArea();
            return v.onApplyWindowInsets(insets);
        });
        web.addJavascriptInterface(new AppBridge(), "AndroidApp");
        ((InputManager) getSystemService(INPUT_SERVICE)).registerInputDeviceListener(pads, null);
        web.loadUrl("file:///android_asset/index.html");
        setContentView(web);
        hideSystemUi();
    }

    /** Avisa o jogo quando um controle é ligado ou desligado. */
    private final InputManager.InputDeviceListener pads = new InputManager.InputDeviceListener() {
        @Override public void onInputDeviceAdded(int id) { js("conn(" + (hasPad() ? 1 : 0) + ")"); }
        @Override public void onInputDeviceRemoved(int id) { js("conn(" + (hasPad() ? 1 : 0) + ")"); }
        @Override public void onInputDeviceChanged(int id) { }
    };

    private static boolean hasPad() {
        for (int id : InputDevice.getDeviceIds()) {
            InputDevice d = InputDevice.getDevice(id);
            // alguns celulares têm sensores que se dizem controle: exige botões A e B de verdade
            if (d != null && !d.isVirtual() && (d.getSources() & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD) {
                boolean[] k = d.hasKeys(KeyEvent.KEYCODE_BUTTON_A, KeyEvent.KEYCODE_BUTTON_B);
                if (k[0] && k[1]) return true;
            }
        }
        return false;
    }

    /** Ponte JS -> Android (botão "Sair do jogo" do título). */
    public class AppBridge {
        @JavascriptInterface
        public void exit() { runOnUiThread(() -> finishAndRemoveTask()); }
    }

    /** Esconde barras de status/navegação (modo imersivo). */
    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    /** Envia ao jogo os insets do recorte da tela (entalhe/câmera) em px CSS. */
    private void pushSafeArea() {
        if (web == null) return;
        float l = 0, t = 0, r = 0, b = 0;
        if (Build.VERSION.SDK_INT >= 28 && lastInsets != null) {
            DisplayCutout c = lastInsets.getDisplayCutout();
            if (c != null) {
                float d = getResources().getDisplayMetrics().density;
                l = c.getSafeInsetLeft() / d; t = c.getSafeInsetTop() / d;
                r = c.getSafeInsetRight() / d; b = c.getSafeInsetBottom() / d;
            }
        }
        String js = String.format(Locale.US,
            "window.__SAFE={l:%.1f,t:%.1f,r:%.1f,b:%.1f};window.dispatchEvent(new Event('resize'));", l, t, r, b);
        web.evaluateJavascript(js, null);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    private String lastAxes = "";

    private static String padName(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_BUTTON_A: return "A";
            case KeyEvent.KEYCODE_BUTTON_B: return "B";
            case KeyEvent.KEYCODE_BUTTON_X: return "X";
            case KeyEvent.KEYCODE_BUTTON_Y: return "Y";
            case KeyEvent.KEYCODE_BUTTON_L1: return "LB";
            case KeyEvent.KEYCODE_BUTTON_R1: return "RB";
            case KeyEvent.KEYCODE_BUTTON_L2: return "LT";
            case KeyEvent.KEYCODE_BUTTON_R2: return "RT";
            case KeyEvent.KEYCODE_BUTTON_START: return "START";
            case KeyEvent.KEYCODE_DPAD_UP: return "U";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "D";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "L";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "R";
            default: return null;
        }
    }

    private static boolean fromPad(int source) {
        return (source & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
            || (source & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    private void js(String code) { if (web != null) web.evaluateJavascript("window.__PAD&&__PAD." + code, null); }

    /** Controle Bluetooth/USB: os botões vão direto para o jogo. */
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        String n = padName(e.getKeyCode());
        if (n != null && (n.length() > 1 || "ABXY".contains(n) || fromPad(e.getSource()))) {
            if (e.getRepeatCount() == 0) js("btn('" + n + "'," + (e.getAction() == KeyEvent.ACTION_DOWN ? 1 : 0) + ")");
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent e) {
        if (fromPad(e.getSource()) && e.getAction() == MotionEvent.ACTION_MOVE) {
            float lt = Math.max(e.getAxisValue(MotionEvent.AXIS_LTRIGGER), e.getAxisValue(MotionEvent.AXIS_BRAKE));
            float rt = Math.max(e.getAxisValue(MotionEvent.AXIS_RTRIGGER), e.getAxisValue(MotionEvent.AXIS_GAS));
            String a = String.format(Locale.US, "axis(%.2f,%.2f,%.0f,%.0f,%.1f,%.1f)", e.getAxisValue(MotionEvent.AXIS_X), e.getAxisValue(MotionEvent.AXIS_Y),
                e.getAxisValue(MotionEvent.AXIS_HAT_X), e.getAxisValue(MotionEvent.AXIS_HAT_Y), lt, rt);
            if (!a.equals(lastAxes)) { lastAxes = a; js(a); }
            return true;
        }
        return super.dispatchGenericMotionEvent(e);
    }

    /** Botão "voltar": o jogo decide (pausa/fecha menu); na tela de título, sai. */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript("(window.__CZ && window.__CZ.androidBack) ? window.__CZ.androidBack() : 'exit'", value -> {
            if (value != null && value.contains("exit")) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (web != null) { web.onPause(); web.pauseTimers(); }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.onResume(); web.resumeTimers(); }
        hideSystemUi();
    }

    @Override
    protected void onDestroy() {
        ((InputManager) getSystemService(INPUT_SERVICE)).unregisterInputDeviceListener(pads);
        if (web != null) { web.destroy(); web = null; }
        super.onDestroy();
    }
}
