package com.forja.app.apk;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.zip.CRC32;
import java.util.zip.Deflater;

/** Escritor de ZIP mínimo com alinhamento das entradas sem compressão (como o zipalign). */
public final class ZipWriter {
    private static final int DOS_TIME = 0;          // 1980-01-01 00:00
    private static final int DOS_DATE = (1 << 5) | 1;

    private final OutputStream out;
    private long offset = 0;
    private final List<Entry> entries = new ArrayList<>();

    private static final class Entry {
        byte[] name; int method; long crc; long csize; long usize; long localOffset;
    }

    public ZipWriter(OutputStream out) { this.out = out; }

    public void add(String name, byte[] data, boolean compress, int align) throws IOException {
        Entry e = new Entry();
        e.name = name.getBytes(StandardCharsets.UTF_8);
        CRC32 crc = new CRC32();
        crc.update(data);
        e.crc = crc.getValue();
        e.usize = data.length;
        byte[] payload = data;
        e.method = 0;
        if (compress && data.length > 0) {
            Deflater d = new Deflater(Deflater.BEST_COMPRESSION, true);
            d.setInput(data);
            d.finish();
            ByteArrayOutputStream bo = new ByteArrayOutputStream(Math.max(64, data.length / 2));
            byte[] buf = new byte[65536];
            while (!d.finished()) { int n = d.deflate(buf); bo.write(buf, 0, n); }
            d.end();
            byte[] comp = bo.toByteArray();
            if (comp.length < data.length) { payload = comp; e.method = 8; }
        }
        e.csize = payload.length;
        e.localOffset = offset;
        int extraLen = 0;
        if (e.method == 0 && align > 1) {
            long dataStart = offset + 30 + e.name.length;
            extraLen = (int) ((align - (dataStart % align)) % align);
        }
        ByteBuffer h = ByteBuffer.allocate(30).order(ByteOrder.LITTLE_ENDIAN);
        h.putInt(0x04034b50).putShort((short) 20).putShort((short) 0x0800).putShort((short) e.method)
         .putShort((short) DOS_TIME).putShort((short) DOS_DATE).putInt((int) e.crc)
         .putInt((int) e.csize).putInt((int) e.usize).putShort((short) e.name.length).putShort((short) extraLen);
        write(h.array());
        write(e.name);
        if (extraLen > 0) write(new byte[extraLen]);
        write(payload);
        entries.add(e);
    }

    public void finish() throws IOException {
        long cdStart = offset;
        for (Entry e : entries) {
            ByteBuffer c = ByteBuffer.allocate(46).order(ByteOrder.LITTLE_ENDIAN);
            c.putInt(0x02014b50).putShort((short) 20).putShort((short) 20).putShort((short) 0x0800).putShort((short) e.method)
             .putShort((short) DOS_TIME).putShort((short) DOS_DATE).putInt((int) e.crc).putInt((int) e.csize).putInt((int) e.usize)
             .putShort((short) e.name.length).putShort((short) 0).putShort((short) 0).putShort((short) 0).putShort((short) 0)
             .putInt(0).putInt((int) e.localOffset);
            write(c.array());
            write(e.name);
        }
        long cdSize = offset - cdStart;
        ByteBuffer z = ByteBuffer.allocate(22).order(ByteOrder.LITTLE_ENDIAN);
        z.putInt(0x06054b50).putShort((short) 0).putShort((short) 0).putShort((short) entries.size()).putShort((short) entries.size())
         .putInt((int) cdSize).putInt((int) cdStart).putShort((short) 0);
        write(z.array());
        out.flush();
    }

    private void write(byte[] b) throws IOException { out.write(b); offset += b.length; }
}
