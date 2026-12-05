package com.forja.app.apk;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.FileInputStream;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.PrivateKey;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.security.spec.PKCS8EncodedKeySpec;

/**
 * Chave de assinatura dos jogos exportados. É criada uma vez por instalação da
 * Forja e guardada na pasta privada do app; usar sempre a mesma chave permite
 * instalar versões novas do mesmo jogo por cima das antigas.
 */
public final class SigningKey {
    public final PrivateKey key;
    public final X509Certificate cert;

    private SigningKey(PrivateKey key, X509Certificate cert) { this.key = key; this.cert = cert; }

    public static synchronized SigningKey loadOrCreate(File dir) throws Exception {
        File kf = new File(dir, "chave.pk8");
        File cf = new File(dir, "certificado.der");
        if (kf.isFile() && cf.isFile()) {
            try {
                PrivateKey k = KeyFactory.getInstance("RSA").generatePrivate(new PKCS8EncodedKeySpec(readFile(kf)));
                X509Certificate c = (X509Certificate) CertificateFactory.getInstance("X.509")
                    .generateCertificate(new ByteArrayInputStream(readFile(cf)));
                return new SigningKey(k, c);
            } catch (Exception broken) {
                // arquivo corrompido: cria outra chave
            }
        }
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Não foi possível criar " + dir);
        KeyPairGenerator g = KeyPairGenerator.getInstance("RSA");
        g.initialize(2048);
        KeyPair kp = g.generateKeyPair();
        X509Certificate c = SelfSignedCert.create(kp, "Forja");
        writeFile(kf, kp.getPrivate().getEncoded());
        writeFile(cf, c.getEncoded());
        return new SigningKey(kp.getPrivate(), c);
    }

    static byte[] readFile(File f) throws IOException { return ApkBuilder.readAll(new FileInputStream(f)); }

    static void writeFile(File f, byte[] b) throws IOException {
        File tmp = new File(f.getPath() + ".tmp");
        try (FileOutputStream o = new FileOutputStream(tmp)) { o.write(b); o.getFD().sync(); }
        if (!tmp.renameTo(f)) throw new IOException("Não foi possível gravar " + f);
    }
}
