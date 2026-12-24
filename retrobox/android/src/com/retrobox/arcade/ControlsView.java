package com.retrobox.arcade;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;

import java.util.ArrayList;

/** Controles de toque desenhados por cima do jogo (multitoque). */
final class ControlsView extends View {
    interface Listener {
        void onTouchInput(int mask, float lx, float ly, float rx, float ry);
        void onMenu();
        void onPointer(float nx, float ny, boolean down);
    }

    static final int T_BTN = 0, T_RECT = 1, T_DPAD = 2, T_STICK = 3, T_MENU = 4;
    /** bits 20..23 = analógico direito (botões C do Nintendo 64) */
    static final int C_UP = 20, C_DOWN = 21, C_LEFT = 22, C_RIGHT = 23;

    static final class El {
        int type, bit; String label;
        float ax, ay, dx, dy, w, h;      // âncora (0..1) + deslocamento e tamanho em dp
        float cx, cy, rw, rh;            // em pixels, calculado no layout
        int pointer = -1; float sx, sy;  // para direcional/analógico
        boolean pressed;
        El(int type, int bit, String label, float ax, float ay, float dx, float dy, float w, float h) {
            this.type = type; this.bit = bit; this.label = label; this.ax = ax; this.ay = ay;
            this.dx = dx; this.dy = dy; this.w = w; this.h = h;
        }
    }

    private final ArrayList<El> els = new ArrayList<El>();
    private final Listener listener;
    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG), stroke = new Paint(Paint.ANTI_ALIAS_FLAG),
            text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final float dp;
    private float scale = 1f, alpha = 0.55f;
    private final RectF gameRect = new RectF();
    private boolean touchGame;
    private int gamePointer = -1;
    private int mask; private float lx, ly, rx, ry;

    ControlsView(Context c, String sys, Listener l, float scale, float alpha) {
        super(c);
        listener = l;
        dp = c.getResources().getDisplayMetrics().density;
        this.scale = scale; this.alpha = alpha;
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(2f * dp);
        text.setTextAlign(Paint.Align.CENTER);
        text.setFakeBoldText(true);
        touchGame = "nds".equals(sys) || "3ds".equals(sys);
        build(sys);
    }

    void setGameRect(float l, float t, float r, float b) { gameRect.set(l, t, r, b); }

    private void add(int type, int bit, String label, float ax, float ay, float dx, float dy, float w, float h) {
        els.add(new El(type, bit, label, ax, ay, dx, dy, w, h));
    }

    /** Losango de 4 botões em volta de (dx,dy) no canto direito de baixo. */
    private void diamond(float dx, float dy, float r, int top, String lt, int left, String ll, int right, String lr, int bottom, String lb) {
        float o = r * 1.15f;
        if (top >= 0) add(T_BTN, top, lt, 1, 1, dx, dy + o, r, r);
        if (left >= 0) add(T_BTN, left, ll, 1, 1, dx + o, dy, r, r);
        if (right >= 0) add(T_BTN, right, lr, 1, 1, dx - o, dy, r, r);
        if (bottom >= 0) add(T_BTN, bottom, lb, 1, 1, dx, dy - o, r, r);
    }

    private void build(String sys) {
        final int B = Pad.B, Y = Pad.Y, A = Pad.A, X = Pad.X, L = Pad.L, R = Pad.R, ST = Pad.START, SE = Pad.SELECT;
        add(T_MENU, -1, "≡", 0.5f, 0, 0, 22, 18, 18);
        boolean n64 = "n64".equals(sys), psx = "psx".equals(sys), ds = "nds".equals(sys), n3ds = "3ds".equals(sys);
        boolean portrait = ds || n3ds;
        float bottomY = portrait ? 120 : 100;
        // esquerda: direcional e/ou analógico
        if (n64) {
            add(T_STICK, 0, "", 0, 1, 100, 95, 62, 62);
            add(T_DPAD, -1, "", 0, 0.42f, 70, 0, 46, 46);
            add(T_RECT, Pad.L2, "Z", 0, 1, 200, 40, 64, 40);
        } else if (n3ds) {
            add(T_STICK, 0, "", 0, 1, 90, 210, 54, 54);
            add(T_DPAD, -1, "", 0, 1, 90, 85, 54, 54);
        } else if (psx) {
            add(T_DPAD, -1, "", 0, 1, 95, 100, 62, 62);
            add(T_STICK, 0, "", 0, 1, 230, 70, 44, 44);
        } else {
            add(T_DPAD, -1, "", 0, 1, 100, bottomY, 66, 66);
        }
        // direita: botões
        if ("nes".equals(sys) || "gb".equals(sys) || "gbc".equals(sys) || "gba".equals(sys) || "sms".equals(sys)
                || "gg".equals(sys) || "pce".equals(sys) || "ngp".equals(sys) || "ws".equals(sys) || "a7800".equals(sys)) {
            String b1 = "sms".equals(sys) || "gg".equals(sys) ? "1" : "pce".equals(sys) ? "II" : "B";
            String b2 = "sms".equals(sys) || "gg".equals(sys) ? "2" : "pce".equals(sys) ? "I" : "A";
            add(T_BTN, B, b1, 1, 1, 150, bottomY - 20, 34, 34);
            add(T_BTN, A, b2, 1, 1, 70, bottomY + 15, 34, 34);
        } else if ("a2600".equals(sys)) {
            add(T_BTN, B, "●", 1, 1, 90, bottomY, 40, 40);
        } else if ("md".equals(sys) || "32x".equals(sys)) {
            add(T_BTN, Y, "A", 1, 1, 200, bottomY - 25, 31, 31);
            add(T_BTN, B, "B", 1, 1, 130, bottomY - 5, 31, 31);
            add(T_BTN, A, "C", 1, 1, 60, bottomY + 15, 31, 31);
            add(T_BTN, L, "X", 1, 1, 200, bottomY + 50, 24, 24);
            add(T_BTN, X, "Y", 1, 1, 130, bottomY + 70, 24, 24);
            add(T_BTN, R, "Z", 1, 1, 60, bottomY + 90, 24, 24);
        } else if (n64) {
            add(T_BTN, A, "A", 1, 1, 150, 70, 34, 34);
            add(T_BTN, B, "B", 1, 1, 215, 120, 30, 30);
            // botões C (analógico direito)
            add(T_BTN, C_UP, "▲", 1, 1, 80, 210, 22, 22);
            add(T_BTN, C_LEFT, "◀", 1, 1, 125, 170, 22, 22);
            add(T_BTN, C_RIGHT, "▶", 1, 1, 35, 170, 22, 22);
            add(T_BTN, C_DOWN, "▼", 1, 1, 80, 130, 22, 22);
        } else if (psx) {
            diamond(100, 100, 30, X, "△", Y, "□", A, "○", B, "✕");
        } else {
            // SNES, DS, 3DS: losango Nintendo
            diamond(100, portrait ? 105 : 100, 30, X, "X", Y, "Y", A, "A", B, "B");
        }
        // ombros
        boolean shoulders = !("nes".equals(sys) || "gb".equals(sys) || "gbc".equals(sys) || "sms".equals(sys) || "gg".equals(sys)
                || "a2600".equals(sys) || "pce".equals(sys) || "md".equals(sys) || "32x".equals(sys) || "ngp".equals(sys)
                || "a7800".equals(sys) || "ws".equals(sys));
        if (shoulders) {
            float sy = portrait ? (n3ds ? 290 : 225) : 0;
            float ay = portrait ? 1 : 0;
            float oy = portrait ? sy : 28;
            add(T_RECT, L, "L", 0, ay, 60, oy, 92, 40);
            add(T_RECT, R, "R", 1, ay, 60, oy, 92, 40);
            if (psx) {
                add(T_RECT, Pad.L2, "L2", 0, 0, 60, 76, 92, 36);
                add(T_RECT, Pad.R2, "R2", 1, 0, 60, 76, 92, 36);
            }
        }
        // start/select
        boolean noSelect = n64 || "md".equals(sys) || "32x".equals(sys) || "sms".equals(sys) || "ngp".equals(sys) || "ws".equals(sys);
        float sty = portrait ? 30 : 28;
        if (noSelect) add(T_RECT, ST, "START", 0.5f, 1, 0, sty, 84, 32);
        else {
            add(T_RECT, SE, "SELECT", 0.5f, 1, -50, sty, 84, 32);
            add(T_RECT, ST, "START", 0.5f, 1, 50, sty, 84, 32);
        }
    }

    @Override protected void onSizeChanged(int w, int h, int ow, int oh) { layoutEls(w, h); }

    private void layoutEls(int w, int h) {
        float s = dp * scale;
        for (El e : els) {
            float ds = e.type == T_MENU ? dp : s;
            e.rw = e.w * ds; e.rh = e.h * ds;
            float ox = e.dx * (e.type == T_MENU ? dp : s), oy = e.dy * (e.type == T_MENU ? dp : s);
            e.cx = e.ax == 0 ? ox : e.ax == 1 ? w - ox : w * e.ax + ox;
            e.cy = e.ay == 0 ? oy : e.ay == 1 ? h - oy : h * e.ay + oy;
        }
    }

    void setLook(float scale, float alpha) {
        this.scale = scale; this.alpha = alpha;
        layoutEls(getWidth(), getHeight());
        invalidate();
    }

    // ------------------------------------------------------------------ desenho
    @Override protected void onDraw(Canvas c) {
        int a = (int) (alpha * 255);
        text.setTextSize(15f * dp * scale);
        for (El e : els) {
            fill.setColor(e.pressed ? 0x00ffffff | ((int) (a * 0.75f) << 24) : 0x00ffffff | ((int) (a * 0.28f) << 24));
            stroke.setColor(0x00ffffff | ((int) (a * 0.9f) << 24));
            text.setColor(0x00ffffff | (a << 24));
            switch (e.type) {
                case T_BTN: case T_MENU:
                    c.drawCircle(e.cx, e.cy, e.rw, fill);
                    c.drawCircle(e.cx, e.cy, e.rw, stroke);
                    if (e.type == T_MENU) text.setTextSize(18f * dp);
                    c.drawText(e.label, e.cx, e.cy + text.getTextSize() * 0.36f, text);
                    if (e.type == T_MENU) text.setTextSize(15f * dp * scale);
                    break;
                case T_RECT: {
                    RectF r = new RectF(e.cx - e.rw / 2, e.cy - e.rh / 2, e.cx + e.rw / 2, e.cy + e.rh / 2);
                    c.drawRoundRect(r, e.rh / 2, e.rh / 2, fill);
                    c.drawRoundRect(r, e.rh / 2, e.rh / 2, stroke);
                    float ts = text.getTextSize();
                    if (e.label.length() > 2) text.setTextSize(ts * 0.72f);
                    c.drawText(e.label, e.cx, e.cy + text.getTextSize() * 0.36f, text);
                    text.setTextSize(ts);
                    break;
                }
                case T_DPAD: drawDpad(c, e, a); break;
                case T_STICK: {
                    fill.setColor(0x00ffffff | ((int) (a * 0.18f) << 24));
                    c.drawCircle(e.cx, e.cy, e.rw, fill);
                    c.drawCircle(e.cx, e.cy, e.rw, stroke);
                    float kx = e.cx, ky = e.cy;
                    if (e.pointer >= 0) { kx = e.sx; ky = e.sy; }
                    fill.setColor(0x00ffffff | ((int) (a * (e.pointer >= 0 ? 0.7f : 0.45f)) << 24));
                    c.drawCircle(kx, ky, e.rw * 0.45f, fill);
                    break;
                }
            }
        }
    }

    private void drawDpad(Canvas c, El e, int a) {
        float r = e.rw, t = r * 0.36f;
        Path p = new Path();
        p.moveTo(e.cx - t, e.cy - r); p.lineTo(e.cx + t, e.cy - r); p.lineTo(e.cx + t, e.cy - t);
        p.lineTo(e.cx + r, e.cy - t); p.lineTo(e.cx + r, e.cy + t); p.lineTo(e.cx + t, e.cy + t);
        p.lineTo(e.cx + t, e.cy + r); p.lineTo(e.cx - t, e.cy + r); p.lineTo(e.cx - t, e.cy + t);
        p.lineTo(e.cx - r, e.cy + t); p.lineTo(e.cx - r, e.cy - t); p.lineTo(e.cx - t, e.cy - t); p.close();
        fill.setColor(0x00ffffff | ((int) (a * 0.28f) << 24));
        c.drawPath(p, fill);
        c.drawPath(p, stroke);
        fill.setColor(0x00ffffff | ((int) (a * 0.75f) << 24));
        int m = mask;
        if ((m & (1 << Pad.UP)) != 0) c.drawRect(e.cx - t, e.cy - r, e.cx + t, e.cy - t, fill);
        if ((m & (1 << Pad.DOWN)) != 0) c.drawRect(e.cx - t, e.cy + t, e.cx + t, e.cy + r, fill);
        if ((m & (1 << Pad.LEFT)) != 0) c.drawRect(e.cx - r, e.cy - t, e.cx - t, e.cy + t, fill);
        if ((m & (1 << Pad.RIGHT)) != 0) c.drawRect(e.cx + t, e.cy - t, e.cx + r, e.cy + t, fill);
    }

    // ------------------------------------------------------------------ toque
    private El hit(float x, float y) {
        El best = null; float bd = Float.MAX_VALUE;
        for (El e : els) {
            float d;
            if (e.type == T_RECT) {
                if (Math.abs(x - e.cx) <= e.rw / 2 + 6 * dp && Math.abs(y - e.cy) <= e.rh / 2 + 6 * dp) d = 0; else continue;
            } else {
                float lim = e.type == T_BTN ? e.rw * 1.35f : e.type == T_MENU ? e.rw * 1.6f : e.rw * 1.5f;
                d = (float) Math.hypot(x - e.cx, y - e.cy);
                if (d > lim) continue;
            }
            if (d < bd) { bd = d; best = e; }
        }
        return best;
    }

    @Override public boolean onTouchEvent(MotionEvent ev) {
        int act = ev.getActionMasked();
        if (act == MotionEvent.ACTION_DOWN || act == MotionEvent.ACTION_POINTER_DOWN) {
            int i = ev.getActionIndex();
            float x = ev.getX(i), y = ev.getY(i);
            El e = hit(x, y);
            if (e != null && e.type == T_MENU) { listener.onMenu(); return true; }
            if (e != null && (e.type == T_DPAD || e.type == T_STICK)) { e.pointer = ev.getPointerId(i); e.sx = x; e.sy = y; }
            else if (e == null && touchGame && gamePointer < 0 && gameRect.contains(x, y)) {
                gamePointer = ev.getPointerId(i);
                listener.onPointer((x - gameRect.left) / gameRect.width(), (y - gameRect.top) / gameRect.height(), true);
            }
        } else if (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_POINTER_UP || act == MotionEvent.ACTION_CANCEL) {
            int id = act == MotionEvent.ACTION_CANCEL ? -2 : ev.getPointerId(ev.getActionIndex());
            for (El e : els) if (e.pointer == id || id == -2) e.pointer = -1;
            if (gamePointer >= 0 && (gamePointer == id || id == -2)) { gamePointer = -1; listener.onPointer(0, 0, false); }
        } else if (act == MotionEvent.ACTION_MOVE) {
            for (int i = 0; i < ev.getPointerCount(); i++) {
                int id = ev.getPointerId(i);
                for (El e : els) if (e.pointer == id) { e.sx = ev.getX(i); e.sy = ev.getY(i); }
                if (id == gamePointer) {
                    float x = ev.getX(i), y = ev.getY(i);
                    listener.onPointer(clamp((x - gameRect.left) / gameRect.width()), clamp((y - gameRect.top) / gameRect.height()), true);
                }
            }
        }
        recompute(ev, act);
        return true;
    }

    private static float clamp(float v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    private void recompute(MotionEvent ev, int act) {
        int m = 0; float nlx = 0, nly = 0, nrx = 0, nry = 0;
        for (El e : els) e.pressed = false;
        int upIdx = (act == MotionEvent.ACTION_UP || act == MotionEvent.ACTION_POINTER_UP) ? ev.getActionIndex() : -1;
        boolean cancel = act == MotionEvent.ACTION_CANCEL;
        for (int i = 0; i < ev.getPointerCount() && !cancel; i++) {
            if (i == upIdx) continue;
            int id = ev.getPointerId(i);
            if (id == gamePointer) continue;
            float x = ev.getX(i), y = ev.getY(i);
            El held = null;
            for (El e : els) if (e.pointer == id) held = e;
            if (held != null) {
                float dx = x - held.cx, dy = y - held.cy, r = held.rw;
                if (held.type == T_DPAD) {
                    float d = (float) Math.hypot(dx, dy);
                    if (d > r * 0.18f) {
                        double ang = Math.toDegrees(Math.atan2(dy, dx));
                        if (ang > -157.5 && ang < -22.5) m |= 1 << Pad.UP;
                        if (ang > 22.5 && ang < 157.5) m |= 1 << Pad.DOWN;
                        if (ang > 112.5 || ang < -112.5) m |= 1 << Pad.LEFT;
                        if (ang > -67.5 && ang < 67.5) m |= 1 << Pad.RIGHT;
                    }
                } else {
                    float d = (float) Math.hypot(dx, dy);
                    if (d > r) { dx = dx * r / d; dy = dy * r / d; }
                    held.sx = held.cx + dx; held.sy = held.cy + dy;
                    nlx = dx / r; nly = dy / r;
                }
                held.pressed = true;
                continue;
            }
            El e = hit(x, y);
            if (e == null || e.type == T_MENU || e.type == T_DPAD || e.type == T_STICK) continue;
            e.pressed = true;
            if (e.bit >= C_UP && e.bit <= C_RIGHT) {
                if (e.bit == C_UP) nry = -1; else if (e.bit == C_DOWN) nry = 1; else if (e.bit == C_LEFT) nrx = -1; else nrx = 1;
            } else if (e.bit >= 0) m |= 1 << e.bit;
        }
        if (m != mask || nlx != lx || nly != ly || nrx != rx || nry != ry) {
            mask = m; lx = nlx; ly = nly; rx = nrx; ry = nry;
            listener.onTouchInput(m, lx, ly, rx, ry);
        }
        invalidate();
    }
}
