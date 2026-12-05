package com.forja.app.apk;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Altera o AndroidManifest.xml binário (AXML) do APK modelo:
 *  - troca textos no "string pool" (pacote, nome do app, versão) reconstruindo o pool;
 *  - troca valores inteiros de atributos (versionCode, screenOrientation).
 * Os índices das strings não mudam, então o resto do arquivo continua válido.
 */
public final class AxmlPatcher {
    private static final int RES_XML_TYPE = 0x0003;
    private static final int RES_STRING_POOL_TYPE = 0x0001;
    private static final int RES_XML_START_ELEMENT_TYPE = 0x0102;
    private static final int UTF8_FLAG = 1 << 8;

    private AxmlPatcher() {}

    public static byte[] patch(byte[] axml, Map<String, String> strings, Map<String, Integer> intAttrs) {
        ByteBuffer in = ByteBuffer.wrap(axml).order(ByteOrder.LITTLE_ENDIAN);
        int type = in.getShort(0) & 0xffff;
        int headerSize = in.getShort(2) & 0xffff;
        if (type != RES_XML_TYPE) throw new IllegalArgumentException("Manifesto binário inválido");
        ByteArrayOutputStream out = new ByteArrayOutputStream(axml.length + 1024);
        out.write(axml, 0, headerSize);
        List<String> pool = null;
        int pos = headerSize;
        while (pos + 8 <= axml.length) {
            int ctype = in.getShort(pos) & 0xffff;
            int csize = in.getInt(pos + 4);
            if (csize <= 0 || pos + csize > axml.length) throw new IllegalArgumentException("Bloco AXML corrompido");
            if (ctype == RES_STRING_POOL_TYPE && pool == null) {
                StringPool sp = StringPool.read(in, pos);
                for (int i = 0; i < sp.strings.size(); i++) {
                    String r = strings.get(sp.strings.get(i));
                    if (r != null) sp.strings.set(i, r);
                }
                pool = sp.strings;
                byte[] b = sp.write();
                out.write(b, 0, b.length);
            } else if (ctype == RES_XML_START_ELEMENT_TYPE && pool != null && intAttrs != null && !intAttrs.isEmpty()) {
                byte[] chunk = new byte[csize];
                System.arraycopy(axml, pos, chunk, 0, csize);
                patchElement(chunk, pool, intAttrs);
                out.write(chunk, 0, chunk.length);
            } else {
                out.write(axml, pos, csize);
            }
            pos += csize;
        }
        byte[] res = out.toByteArray();
        ByteBuffer.wrap(res).order(ByteOrder.LITTLE_ENDIAN).putInt(4, res.length);
        return res;
    }

    private static void patchElement(byte[] chunk, List<String> pool, Map<String, Integer> intAttrs) {
        ByteBuffer b = ByteBuffer.wrap(chunk).order(ByteOrder.LITTLE_ENDIAN);
        int headerSize = b.getShort(2) & 0xffff;
        int ext = headerSize; // ResXMLTree_attrExt
        int attrStart = b.getShort(ext + 8) & 0xffff;
        int attrSize = b.getShort(ext + 10) & 0xffff;
        int attrCount = b.getShort(ext + 12) & 0xffff;
        for (int i = 0; i < attrCount; i++) {
            int a = ext + attrStart + i * attrSize;
            int nameIdx = b.getInt(a + 4);
            if (nameIdx < 0 || nameIdx >= pool.size()) continue;
            Integer v = intAttrs.get(pool.get(nameIdx));
            if (v == null) continue;
            b.putInt(a + 8, -1);            // rawValue: nenhum texto
            b.putShort(a + 12, (short) 8);  // Res_value.size
            b.put(a + 14, (byte) 0);
            b.put(a + 15, (byte) 0x10);     // TYPE_INT_DEC
            b.putInt(a + 16, v);
        }
    }

    /** String pool (UTF-8 ou UTF-16) com leitura e reescrita. */
    static final class StringPool {
        int flags;
        List<String> strings = new ArrayList<>();
        int[] styleOffsets = new int[0];
        byte[] styleData = new byte[0];

        static StringPool read(ByteBuffer b, int base) {
            StringPool sp = new StringPool();
            int headerSize = b.getShort(base + 2) & 0xffff;
            int size = b.getInt(base + 4);
            int stringCount = b.getInt(base + 8);
            int styleCount = b.getInt(base + 12);
            sp.flags = b.getInt(base + 16);
            int stringsStart = b.getInt(base + 20);
            int stylesStart = b.getInt(base + 24);
            boolean utf8 = (sp.flags & UTF8_FLAG) != 0;
            int offs = base + headerSize;
            for (int i = 0; i < stringCount; i++) {
                int o = base + stringsStart + b.getInt(offs + i * 4);
                sp.strings.add(utf8 ? readUtf8(b, o) : readUtf16(b, o));
            }
            sp.styleOffsets = new int[styleCount];
            for (int i = 0; i < styleCount; i++) sp.styleOffsets[i] = b.getInt(offs + stringCount * 4 + i * 4);
            if (styleCount > 0 && stylesStart > 0) {
                int len = size - stylesStart;
                sp.styleData = new byte[len];
                for (int i = 0; i < len; i++) sp.styleData[i] = b.get(base + stylesStart + i);
            }
            return sp;
        }

        byte[] write() {
            boolean utf8 = (flags & UTF8_FLAG) != 0;
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            int[] offsets = new int[strings.size()];
            for (int i = 0; i < strings.size(); i++) {
                offsets[i] = data.size();
                byte[] e = utf8 ? encUtf8(strings.get(i)) : encUtf16(strings.get(i));
                data.write(e, 0, e.length);
            }
            while (data.size() % 4 != 0) data.write(0);
            int headerSize = 28;
            int stringCount = strings.size();
            int styleCount = styleOffsets.length;
            int stringsStart = headerSize + stringCount * 4 + styleCount * 4;
            int stylesStart = styleCount > 0 ? stringsStart + data.size() : 0;
            int size = stringsStart + data.size() + (styleCount > 0 ? styleData.length : 0);
            ByteBuffer o = ByteBuffer.allocate(size).order(ByteOrder.LITTLE_ENDIAN);
            o.putShort((short) RES_STRING_POOL_TYPE).putShort((short) headerSize).putInt(size);
            o.putInt(stringCount).putInt(styleCount).putInt(flags & ~1 /* não está mais ordenado */);
            o.putInt(stringsStart).putInt(stylesStart);
            for (int off : offsets) o.putInt(off);
            for (int so : styleOffsets) o.putInt(so);
            o.put(data.toByteArray());
            if (styleCount > 0) o.put(styleData);
            return o.array();
        }

        private static String readUtf16(ByteBuffer b, int o) {
            int len = b.getShort(o) & 0xffff;
            if ((len & 0x8000) != 0) { len = ((len & 0x7fff) << 16) | (b.getShort(o + 2) & 0xffff); o += 4; } else o += 2;
            char[] c = new char[len];
            for (int i = 0; i < len; i++) c[i] = b.getChar(o + i * 2);
            return new String(c);
        }

        private static String readUtf8(ByteBuffer b, int o) {
            int l = b.get(o) & 0xff; // tamanho em UTF-16 (ignorado)
            o += (l & 0x80) != 0 ? 2 : 1;
            int n = b.get(o) & 0xff;
            if ((n & 0x80) != 0) { n = ((n & 0x7f) << 8) | (b.get(o + 1) & 0xff); o += 2; } else o += 1;
            byte[] bytes = new byte[n];
            for (int i = 0; i < n; i++) bytes[i] = b.get(o + i);
            return new String(bytes, StandardCharsets.UTF_8);
        }

        private static byte[] encUtf16(String s) {
            int len = s.length();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (len > 0x7fff) { int hi = (len >> 16) | 0x8000; out.write(hi & 0xff); out.write(hi >> 8); out.write((len & 0xffff) & 0xff); out.write((len & 0xffff) >> 8); }
            else { out.write(len & 0xff); out.write(len >> 8); }
            for (int i = 0; i < len; i++) { char c = s.charAt(i); out.write(c & 0xff); out.write(c >> 8); }
            out.write(0); out.write(0);
            return out.toByteArray();
        }

        private static byte[] encUtf8(String s) {
            byte[] bytes = s.getBytes(StandardCharsets.UTF_8);
            int u16 = s.length();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (u16 > 0x7f) { out.write(((u16 >> 8) & 0x7f) | 0x80); out.write(u16 & 0xff); } else out.write(u16);
            int n = bytes.length;
            if (n > 0x7f) { out.write(((n >> 8) & 0x7f) | 0x80); out.write(n & 0xff); } else out.write(n);
            out.write(bytes, 0, n);
            out.write(0);
            return out.toByteArray();
        }
    }
}
