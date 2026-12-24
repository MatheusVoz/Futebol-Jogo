package com.retrobox.arcade;

import android.content.Context;
import android.os.Build;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Consoles e núcleos libretro. Os núcleos (emuladores) não vão dentro do APK: são baixados do
 * servidor oficial do libretro na primeira vez que um console é usado e ficam guardados no app.
 * Assim o APK fica pequeno (alguns MB) e cada um só baixa o que for jogar.
 */
final class Cores {
    static final class Sys {
        final String id, name, core, exts;
        final boolean portrait, analog, arm64Only;
        Sys(String id, String name, String core, String exts, boolean portrait, boolean analog, boolean arm64Only) {
            this.id = id; this.name = name; this.core = core; this.exts = exts;
            this.portrait = portrait; this.analog = analog; this.arm64Only = arm64Only;
        }
    }

    static final Sys[] SYSTEMS = {
        new Sys("nes",  "Nintendo (NES)",        "fceumm",                 "nes fds unf unif", false, false, false),
        new Sys("snes", "Super Nintendo",        "snes9x",                 "sfc smc swc fig bs", false, false, false),
        new Sys("n64",  "Nintendo 64",           "mupen64plus_next_gles3", "n64 z64 v64", false, true, false),
        new Sys("gb",   "Game Boy",              "gambatte",               "gb", false, false, false),
        new Sys("gbc",  "Game Boy Color",        "gambatte",               "gbc", false, false, false),
        new Sys("gba",  "Game Boy Advance",      "mgba",                   "gba", false, false, false),
        new Sys("nds",  "Nintendo DS",           "melonds",                "nds", true, false, false),
        new Sys("3ds",  "Nintendo 3DS",          "panda3ds",               "3ds cci cxi 3dsx app elf", true, true, true),
        new Sys("md",   "Mega Drive",            "genesis_plus_gx",        "md gen smd bin", false, false, false),
        new Sys("sms",  "Master System",         "genesis_plus_gx",        "sms", false, false, false),
        new Sys("gg",   "Game Gear",             "genesis_plus_gx",        "gg", false, false, false),
        new Sys("32x",  "Sega 32X",              "picodrive",              "32x", false, false, false),
        new Sys("psx",  "PlayStation",           "pcsx_rearmed",           "cue chd pbp m3u ccd toc", false, true, false),
        new Sys("pce",  "PC Engine",             "mednafen_pce_fast",      "pce sgx", false, false, false),
        new Sys("a2600","Atari 2600",            "stella2014",             "a26", false, false, false),
        new Sys("a7800","Atari 7800",            "prosystem",              "a78", false, false, false),
        new Sys("ngp",  "Neo Geo Pocket",        "mednafen_ngp",           "ngp ngc", false, false, false),
        new Sys("ws",   "WonderSwan",            "mednafen_wswan",         "ws wsc", false, false, false),
    };

    static Sys get(String id) {
        for (Sys s : SYSTEMS) if (s.id.equals(id)) return s;
        return null;
    }

    /** Console pela extensão do arquivo (ou null). */
    static Sys forFile(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        int dot = n.lastIndexOf('.');
        if (dot < 0) return null;
        String ext = n.substring(dot + 1);
        if (ext.equals("iso") || ext.equals("img")) return get("psx");
        for (Sys s : SYSTEMS) for (String e : s.exts.split(" ")) if (e.equals(ext)) return s;
        return null;
    }

    static String abi() {
        for (String a : Build.SUPPORTED_ABIS) {
            if ("arm64-v8a".equals(a)) return a;
            if ("armeabi-v7a".equals(a)) return a;
        }
        return "armeabi-v7a";
    }

    static File coreFile(Context c, Sys s) {
        File d = new File(c.getFilesDir(), "cores/" + abi());
        d.mkdirs();
        return new File(d, s.core + "_libretro_android.so");
    }

    static boolean installed(Context c, Sys s) {
        File f = coreFile(c, s);
        return f.isFile() && f.length() > 10000;
    }

    interface Progress { void update(int pct, String msg); }

    /** Baixa e instala o núcleo do console. Lança IOException com mensagem amigável. */
    static void download(Context c, Sys s, Progress p) throws IOException {
        if (s.arm64Only && !"arm64-v8a".equals(abi()))
            throw new IOException("O " + s.name + " só funciona em celulares de 64 bits.");
        String url = "https://buildbot.libretro.com/nightly/android/latest/" + abi() + "/" + s.core + "_libretro_android.so.zip";
        File out = coreFile(c, s);
        File tmp = new File(out.getPath() + ".part");
        HttpURLConnection con = null;
        try {
            con = (HttpURLConnection) new URL(url).openConnection();
            con.setConnectTimeout(20000);
            con.setReadTimeout(30000);
            con.setRequestProperty("User-Agent", "RetroBox");
            int code = con.getResponseCode();
            if (code != 200) throw new IOException("O servidor de emuladores respondeu " + code + ".");
            long total = con.getContentLength();
            InputStream raw = con.getInputStream();
            CountingStream cin = new CountingStream(raw);
            ZipInputStream zin = new ZipInputStream(cin);
            ZipEntry e;
            boolean ok = false;
            byte[] buf = new byte[65536];
            while ((e = zin.getNextEntry()) != null) {
                if (!e.getName().endsWith(".so")) continue;
                FileOutputStream o = new FileOutputStream(tmp);
                try {
                    int n;
                    long last = 0;
                    while ((n = zin.read(buf)) > 0) {
                        o.write(buf, 0, n);
                        long now = System.currentTimeMillis();
                        if (p != null && now - last > 250) {
                            last = now;
                            int pct = total > 0 ? (int) (cin.count * 100 / total) : -1;
                            p.update(pct, (cin.count / (1024 * 1024)) + " MB");
                        }
                    }
                } finally { o.close(); }
                ok = true;
                break;
            }
            zin.close();
            if (!ok || tmp.length() < 10000) throw new IOException("O arquivo do emulador veio incompleto.");
            if (out.exists()) out.delete();
            if (!tmp.renameTo(out)) throw new IOException("Não consegui salvar o emulador.");
            if (p != null) p.update(100, "pronto");
        } catch (java.net.UnknownHostException ex) {
            throw new IOException("Sem internet. Conecte-se para baixar o emulador do " + s.name + " (só na primeira vez).");
        } catch (java.net.SocketTimeoutException ex) {
            throw new IOException("A internet está muito lenta. Tente de novo.");
        } finally {
            if (con != null) con.disconnect();
            if (tmp.exists()) tmp.delete();
        }
    }

    private static final class CountingStream extends java.io.FilterInputStream {
        volatile long count;
        CountingStream(InputStream in) { super(in); }
        @Override public int read() throws IOException { int b = super.read(); if (b >= 0) count++; return b; }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            int n = super.read(b, off, len); if (n > 0) count += n; return n;
        }
    }

    /** Opções dos núcleos (valores testados para rodar leve no celular). */
    static String[] options(String sys) {
        if ("n64".equals(sys)) return new String[] {
            "mupen64plus-cpucore", "dynamic_recompiler",
            "mupen64plus-rdp-plugin", "gliden64",
            "mupen64plus-rsp-plugin", "hle",
            "mupen64plus-43screensize", "640x480",
            "mupen64plus-aspect", "4:3",
            "mupen64plus-ThreadedRenderer", "False",
            "mupen64plus-EnableFBEmulation", "True",
            "mupen64plus-EnableCopyColorToRDRAM", "Off",
            "mupen64plus-EnableCopyDepthToRDRAM", "Off",
            "mupen64plus-MultiSampling", "0",
            "mupen64plus-BilinearMode", "standard",
            "mupen64plus-EnableShadersStorage", "True",
            "mupen64plus-EnableTextureCache", "True",
            "mupen64plus-FrameDuping", "True",
            "mupen64plus-Framerate", "Original",
            "mupen64plus-astick-deadzone", "15",
            "mupen64plus-astick-sensitivity", "100",
            "mupen64plus-pak1", "memory",
        };
        if ("nds".equals(sys)) return new String[] {
            "melonds_console_mode", "DS",
            "melonds_boot_directly", "enabled",
            "melonds_jit_enable", "enabled",
            "melonds_jit_fast_memory", "enabled",
            "melonds_threaded_renderer", "enabled",
            "melonds_screen_layout", "Top/Bottom",
            "melonds_screen_gap", "0",
            "melonds_touch_mode", "Touch",
            "melonds_audio_interpolation", "None",
            "melonds_mic_input", "Silence",
        };
        if ("psx".equals(sys)) return new String[] {
            "pcsx_rearmed_drc", "enabled",
            "pcsx_rearmed_pad1type", "analog",
            "pcsx_rearmed_frameskip_type", "disabled",
        };
        if ("snes".equals(sys)) return new String[] { "snes9x_audio_interpolation", "none" };
        if ("md".equals(sys) || "sms".equals(sys) || "gg".equals(sys)) return new String[] { "genesis_plus_gx_bram", "per game" };
        return new String[0];
    }
}
