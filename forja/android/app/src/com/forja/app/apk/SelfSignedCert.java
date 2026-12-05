package com.forja.app.apk;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.math.BigInteger;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.PrivateKey;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;

/**
 * Gera um certificado X.509 v3 autoassinado (SHA256withRSA) codificando o DER
 * à mão — o Android não tem API pública para isso. Usado para assinar os APKs.
 */
public final class SelfSignedCert {
    private SelfSignedCert() {}

    public static X509Certificate create(KeyPair kp, String commonName) throws Exception {
        byte[] algId = seq(cat(oid(new int[]{1, 2, 840, 113549, 1, 1, 11}), new byte[]{0x05, 0x00}));
        byte[] name = seq(set(seq(cat(oid(new int[]{2, 5, 4, 3}), tlv(0x0c, commonName.getBytes(StandardCharsets.UTF_8))))));
        SimpleDateFormat f = new SimpleDateFormat("yyMMddHHmmss'Z'", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        long now = System.currentTimeMillis();
        byte[] notBefore = tlv(0x17, f.format(new Date(now - 86400000L)).getBytes(StandardCharsets.US_ASCII));
        byte[] notAfter = tlv(0x17, "491231235959Z".getBytes(StandardCharsets.US_ASCII));
        byte[] serial = tlv(0x02, new BigInteger(63, new SecureRandom()).add(BigInteger.ONE).toByteArray());
        byte[] version = tlv(0xa0, tlv(0x02, new byte[]{2}));
        byte[] tbs = seq(cat(version, serial, algId, name, seq(cat(notBefore, notAfter)), name, kp.getPublic().getEncoded()));
        Signature s = Signature.getInstance("SHA256withRSA");
        s.initSign(kp.getPrivate());
        s.update(tbs);
        byte[] sig = s.sign();
        byte[] bitString = tlv(0x03, cat(new byte[]{0}, sig));
        byte[] cert = seq(cat(tbs, algId, bitString));
        return (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(cert));
    }

    // ---------------------------------------------------------------- DER
    static byte[] tlv(int tag, byte[] v) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(tag);
        int n = v.length;
        if (n < 0x80) o.write(n);
        else if (n < 0x100) { o.write(0x81); o.write(n); }
        else if (n < 0x10000) { o.write(0x82); o.write(n >> 8); o.write(n & 0xff); }
        else { o.write(0x83); o.write(n >> 16); o.write((n >> 8) & 0xff); o.write(n & 0xff); }
        o.write(v, 0, n);
        return o.toByteArray();
    }
    static byte[] seq(byte[] v) { return tlv(0x30, v); }
    static byte[] set(byte[] v) { return tlv(0x31, v); }
    static byte[] cat(byte[]... parts) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.write(p, 0, p.length);
        return o.toByteArray();
    }
    static byte[] oid(int[] arcs) {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        o.write(arcs[0] * 40 + arcs[1]);
        for (int i = 2; i < arcs.length; i++) {
            long v = arcs[i];
            byte[] tmp = new byte[10];
            int k = 0;
            do { tmp[k++] = (byte) (v & 0x7f); v >>= 7; } while (v > 0);
            for (int j = k - 1; j >= 0; j--) o.write(tmp[j] | (j > 0 ? 0x80 : 0));
        }
        return tlv(0x06, o.toByteArray());
    }

    /** Só para referência: PrivateKey exportada em PKCS#8 é kp.getPrivate().getEncoded(). */
    public static byte[] pkcs8(PrivateKey k) { return k.getEncoded(); }
}
