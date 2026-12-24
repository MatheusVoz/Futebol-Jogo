package com.retrobox.arcade;

import android.content.Context;
import android.content.SharedPreferences;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;

import org.json.JSONObject;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;

/**
 * Leitura de controles físicos (USB, Bluetooth, teclado) e tradução para o RetroPad do libretro.
 *
 * Aceita controles "padrão" (BUTTON_A/B/X/Y...), controles genéricos USB que mandam BUTTON_1..16,
 * direcional como teclas (DPAD_*), como eixo de chapéu (HAT_X/HAT_Y) ou como analógico (AXIS_X/Y),
 * gatilhos analógicos e controles que o Android não marca como "gamepad" (só joystick, dpad ou teclado).
 * O usuário pode remapear tudo na tela "Configurar controle" (o mapa fica em SharedPreferences "pad").
 */
final class Pad {
    // bits do RetroPad
    static final int B = 0, Y = 1, SELECT = 2, START = 3, UP = 4, DOWN = 5, LEFT = 6, RIGHT = 7,
            A = 8, X = 9, L = 10, R = 11, L2 = 12, R2 = 13, L3 = 14, R3 = 15;
    /** ação especial: abrir o menu de pausa */
    static final int MENU = 16;
    static final String[] NAMES = { "B", "Y", "Select", "Start", "Cima", "Baixo", "Esquerda", "Direita",
            "A", "X", "L", "R", "L2", "R2", "L3", "R3", "Menu" };

    /** mapa: "k<keycode>" ou "a<eixo>+" / "a<eixo>-" -> bit */
    private final HashMap<String, Integer> map = new HashMap<String, Integer>();
    private boolean custom;

    // estado atual
    private int keyMask, axisMask;
    private final int[] keyCount = new int[17];   // vários códigos podem apertar o mesmo bit
    float lx, ly, rx, ry;
    boolean menuPressed;
    /** usar o analógico esquerdo também como direcional (consoles sem analógico) */
    boolean stickAsDpad = true;

    Pad(Context c) { load(c); }

    // ------------------------------------------------------------------ mapa
    static HashMap<String, Integer> defaults() {
        HashMap<String, Integer> m = new HashMap<String, Integer>();
        // controle padrão Android (posição física, como no RetroArch: botão de baixo = B do Super Nintendo)
        k(m, KeyEvent.KEYCODE_BUTTON_A, B);
        k(m, KeyEvent.KEYCODE_BUTTON_B, A);
        k(m, KeyEvent.KEYCODE_BUTTON_X, Y);
        k(m, KeyEvent.KEYCODE_BUTTON_Y, X);
        k(m, KeyEvent.KEYCODE_BUTTON_C, X);
        k(m, KeyEvent.KEYCODE_BUTTON_Z, R2);
        k(m, KeyEvent.KEYCODE_BUTTON_L1, L);
        k(m, KeyEvent.KEYCODE_BUTTON_R1, R);
        k(m, KeyEvent.KEYCODE_BUTTON_L2, L2);
        k(m, KeyEvent.KEYCODE_BUTTON_R2, R2);
        k(m, KeyEvent.KEYCODE_BUTTON_THUMBL, L3);
        k(m, KeyEvent.KEYCODE_BUTTON_THUMBR, R3);
        k(m, KeyEvent.KEYCODE_BUTTON_START, START);
        k(m, KeyEvent.KEYCODE_BUTTON_SELECT, SELECT);
        k(m, KeyEvent.KEYCODE_BUTTON_MODE, MENU);
        k(m, KeyEvent.KEYCODE_DPAD_UP, UP);
        k(m, KeyEvent.KEYCODE_DPAD_DOWN, DOWN);
        k(m, KeyEvent.KEYCODE_DPAD_LEFT, LEFT);
        k(m, KeyEvent.KEYCODE_DPAD_RIGHT, RIGHT);
        k(m, KeyEvent.KEYCODE_DPAD_CENTER, A);
        // controles genéricos USB (DirectInput): 1=triângulo/cima, 2=bola/direita, 3=xis/baixo, 4=quadrado/esquerda
        k(m, 188, X);  k(m, 189, A);  k(m, 190, B);  k(m, 191, Y);
        k(m, 192, L);  k(m, 193, R);  k(m, 194, L2); k(m, 195, R2);
        k(m, 196, SELECT); k(m, 197, START); k(m, 198, L3); k(m, 199, R3);
        // teclado
        k(m, KeyEvent.KEYCODE_X, A);
        k(m, KeyEvent.KEYCODE_Z, B);
        k(m, KeyEvent.KEYCODE_S, X);
        k(m, KeyEvent.KEYCODE_A, Y);
        k(m, KeyEvent.KEYCODE_Q, L);
        k(m, KeyEvent.KEYCODE_W, R);
        k(m, KeyEvent.KEYCODE_ENTER, START);
        k(m, KeyEvent.KEYCODE_SHIFT_RIGHT, SELECT);
        k(m, KeyEvent.KEYCODE_SPACE, SELECT);
        k(m, KeyEvent.KEYCODE_ESCAPE, MENU);
        // eixos: chapéu = direcional; gatilhos analógicos = L2/R2
        m.put("a" + MotionEvent.AXIS_HAT_X + "-", LEFT);
        m.put("a" + MotionEvent.AXIS_HAT_X + "+", RIGHT);
        m.put("a" + MotionEvent.AXIS_HAT_Y + "-", UP);
        m.put("a" + MotionEvent.AXIS_HAT_Y + "+", DOWN);
        m.put("a" + MotionEvent.AXIS_LTRIGGER + "+", L2);
        m.put("a" + MotionEvent.AXIS_RTRIGGER + "+", R2);
        m.put("a" + MotionEvent.AXIS_BRAKE + "+", L2);
        m.put("a" + MotionEvent.AXIS_GAS + "+", R2);
        return m;
    }

    private static void k(HashMap<String, Integer> m, int code, int bit) { m.put("k" + code, bit); }

    void load(Context c) {
        map.clear();
        custom = false;
        SharedPreferences p = c.getSharedPreferences("pad", Context.MODE_PRIVATE);
        String js = p.getString("map", "");
        stickAsDpad = p.getBoolean("stickAsDpad", true);
        if (js.length() > 2) {
            try {
                JSONObject o = new JSONObject(js);
                Iterator<String> it = o.keys();
                while (it.hasNext()) { String key = it.next(); map.put(key, o.getInt(key)); }
                custom = !map.isEmpty();
            } catch (Exception ignored) { map.clear(); }
        }
        if (!custom) map.putAll(defaults());
    }

    static String defaultsJson() { return new JSONObject(toStringMap(defaults())).toString(); }

    static String currentJson(Context c) {
        String js = c.getSharedPreferences("pad", Context.MODE_PRIVATE).getString("map", "");
        return js.length() > 2 ? js : defaultsJson();
    }

    private static Map<String, Integer> toStringMap(HashMap<String, Integer> m) { return m; }

    // ------------------------------------------------------------------ dispositivos
    /** É um evento de controle/teclado físico (não a tela, não botões do próprio celular)? */
    static boolean isPhysical(InputDevice d) {
        if (d == null || d.isVirtual()) return false;
        int s = d.getSources();
        return (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
                || (s & InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD
                || (s & InputDevice.SOURCE_KEYBOARD) == InputDevice.SOURCE_KEYBOARD;
    }

    static boolean isGameController(InputDevice d) {
        if (d == null || d.isVirtual()) return false;
        int s = d.getSources();
        return (s & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD
                || (s & InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK;
    }

    /** Teclas do próprio aparelho que nunca devem ser capturadas. */
    static boolean isSystemKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_VOLUME_UP: case KeyEvent.KEYCODE_VOLUME_DOWN: case KeyEvent.KEYCODE_VOLUME_MUTE:
            case KeyEvent.KEYCODE_POWER: case KeyEvent.KEYCODE_HOME: case KeyEvent.KEYCODE_APP_SWITCH:
            case KeyEvent.KEYCODE_CAMERA: case KeyEvent.KEYCODE_FOCUS: case KeyEvent.KEYCODE_SLEEP:
            case KeyEvent.KEYCODE_WAKEUP: case KeyEvent.KEYCODE_ASSIST: case KeyEvent.KEYCODE_VOICE_ASSIST:
                return true;
        }
        return false;
    }

    /** Bit (0..16) desta tecla, ou -1. */
    int bitForKey(KeyEvent e) {
        int code = e.getKeyCode();
        if (isSystemKey(code)) return -1;
        Integer b = map.get("k" + code);
        if (b != null) return b;
        // alguns controles USB mandam "voltar" no botão B e "menu" no Start
        if (isGameController(e.getDevice())) {
            if (code == KeyEvent.KEYCODE_BACK) return B;
            if (code == KeyEvent.KEYCODE_MENU) return START;
            // qualquer outro BUTTON_13..16 desconhecido vira algo útil
            if (code >= 200 && code <= 203) return new int[] { L3, R3, SELECT, START }[code - 200];
        }
        return -1;
    }

    /** Processa uma tecla. Devolve true se foi usada pelo controle. */
    boolean onKey(KeyEvent e) {
        if (!isPhysical(e.getDevice())) return false;
        int bit = bitForKey(e);
        if (bit < 0) return false;
        if (e.getRepeatCount() > 0) return true;
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        if (e.getAction() != KeyEvent.ACTION_DOWN && e.getAction() != KeyEvent.ACTION_UP) return true;
        if (down) keyCount[bit]++; else keyCount[bit] = Math.max(0, keyCount[bit] - 1);
        if (bit == MENU) { if (down) menuPressed = true; return true; }
        if (keyCount[bit] > 0) keyMask |= 1 << bit; else keyMask &= ~(1 << bit);
        return true;
    }

    /** Processa movimento de joystick (analógicos, chapéu, gatilhos). Devolve true se foi usado. */
    boolean onMotion(MotionEvent e) {
        InputDevice d = e.getDevice();
        if (d == null || d.isVirtual()) return false;
        if ((e.getSource() & InputDevice.SOURCE_CLASS_JOYSTICK) == 0) return false;
        if (e.getAction() != MotionEvent.ACTION_MOVE) return false;

        lx = dead(e.getAxisValue(MotionEvent.AXIS_X));
        ly = dead(e.getAxisValue(MotionEvent.AXIS_Y));
        boolean hasR = d.getMotionRange(MotionEvent.AXIS_RX, e.getSource()) != null
                && d.getMotionRange(MotionEvent.AXIS_RY, e.getSource()) != null;
        boolean triggersOnZ = map.containsKey("a" + MotionEvent.AXIS_Z + "+") || map.containsKey("a" + MotionEvent.AXIS_RZ + "+");
        if (hasR) {
            rx = dead(e.getAxisValue(MotionEvent.AXIS_RX));
            ry = dead(e.getAxisValue(MotionEvent.AXIS_RY));
        } else if (!triggersOnZ) {
            rx = dead(e.getAxisValue(MotionEvent.AXIS_Z));
            ry = dead(e.getAxisValue(MotionEvent.AXIS_RZ));
        }

        int m = 0;
        for (Map.Entry<String, Integer> en : map.entrySet()) {
            String k = en.getKey();
            if (k.charAt(0) != 'a') continue;
            int bit = en.getValue();
            if (bit < 0 || bit > 16) continue;
            char sign = k.charAt(k.length() - 1);
            int axis;
            try { axis = Integer.parseInt(k.substring(1, k.length() - 1)); } catch (Exception ex) { continue; }
            if (d.getMotionRange(axis, e.getSource()) == null) continue;
            float v = e.getAxisValue(axis);
            boolean on = sign == '+' ? v > 0.5f : v < -0.5f;
            if (on) {
                if (bit == MENU) { if ((axisMask & (1 << MENU)) == 0) menuPressed = true; m |= 1 << MENU; }
                else m |= 1 << bit;
            }
        }
        axisMask = m;
        return true;
    }

    private static float dead(float v) { return Math.abs(v) < 0.12f ? 0f : v; }

    /** Máscara final do RetroPad (16 bits). */
    int mask() {
        int m = (keyMask | axisMask) & 0xffff;
        if (stickAsDpad) {
            if (lx < -0.5f) m |= 1 << LEFT;
            if (lx > 0.5f) m |= 1 << RIGHT;
            if (ly < -0.5f) m |= 1 << UP;
            if (ly > 0.5f) m |= 1 << DOWN;
        }
        return m;
    }

    boolean takeMenu() { boolean b = menuPressed; menuPressed = false; return b; }

    void clear() {
        keyMask = axisMask = 0;
        for (int i = 0; i < keyCount.length; i++) keyCount[i] = 0;
        lx = ly = rx = ry = 0;
    }

    static String keyName(int code) {
        String s = KeyEvent.keyCodeToString(code);
        if (s.startsWith("KEYCODE_")) s = s.substring(8);
        return s;
    }

    static String axisName(int axis) {
        String s = MotionEvent.axisToString(axis);
        if (s.startsWith("AXIS_")) s = s.substring(5);
        return s;
    }
}
