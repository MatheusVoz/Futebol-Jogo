package com.retrobox.arcade;

/** Ponte JNI para o frontend libretro nativo (android/jni/retro.c). */
final class Retro {
    static boolean loaded;
    static String loadError = "";
    static {
        try { System.loadLibrary("retrobox"); loaded = true; }
        catch (Throwable t) { loaded = false; loadError = String.valueOf(t.getMessage()); }
    }

    static native String load(String corePath, String romPath, byte[] rom, String sysDir, String saveDir, String[] opts);
    /** base_w, base_h, max_w, max_h, aspecto*10000, fps*1000, taxa de áudio, usa GPU, quadro_w, quadro_h */
    static native int[] info();
    static native void setSurface(android.view.Surface s);
    static native boolean surfacePending();
    static native void service();
    static native void viewport(int x, int y, int w, int h);
    static native int run();
    static native int audio(short[] out);
    static native void audioClear();
    static native void input(int mask, int lx, int ly, int rx, int ry);
    static native void pointer(int x, int y, boolean down);
    static native byte[] saveState();
    static native boolean loadState(byte[] data);
    static native void reset();
    static native byte[] sram();
    static native void setSram(byte[] data);
    static native void unload();
    /** [largura, altura, pixels ARGB...] do quadro atual, ou null. Rodar na thread da emulação. */
    static native int[] snapshot();
}
