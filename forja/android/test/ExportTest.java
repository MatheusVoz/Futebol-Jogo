import com.forja.app.apk.ApkBuilder;
import com.forja.app.apk.SigningKey;

import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.nio.file.Files;
import javax.imageio.ImageIO;

/**
 * Teste no computador do exportador de APK (o mesmo código que roda no celular).
 *   java ExportTest <template.apk> <game-data.js> <icone.png> <saida.apk> <pasta-chave> <nome> <pacote> <orientação> [icone-adaptavel.png]
 */
public class ExportTest {
    public static void main(String[] a) throws Exception {
        File template = new File(a[0]);
        byte[] game = Files.readAllBytes(new File(a[1]).toPath());
        byte[] icon = Files.readAllBytes(new File(a[2]).toPath());
        byte[] adaptive = a.length > 8 ? Files.readAllBytes(new File(a[8]).toPath()) : icon;
        File out = new File(a[3]);
        ApkBuilder.Info info = new ApkBuilder.Info();
        info.name = a[5];
        info.packageId = a[6];
        info.portrait = "portrait".equals(a[7]);
        info.versionName = "2.3";
        info.versionCode = 7;
        File unsigned = new File(out.getPath() + ".unsigned");
        long t0 = System.currentTimeMillis();
        java.util.Map<String, byte[]> media = null;
        String mf = System.getenv("FORJA_TEST_MEDIA"); // vídeo de teste: entra como assets/www/media/teste.mp4
        if (mf != null && !mf.isEmpty()) { media = new java.util.LinkedHashMap<>(); media.put("assets/www/media/teste.mp4", Files.readAllBytes(new File(mf).toPath())); }
        ApkBuilder.assemble(template, info, game, media, icon, adaptive, ExportTest::scale, unsigned,
            (pct, msg) -> { });
        SigningKey key = SigningKey.loadOrCreate(new File(a[4]));
        ApkBuilder.sign(unsigned, out, key.key, key.cert);
        unsigned.delete();
        System.out.println("APK de teste: " + out + " (" + out.length() / 1024 + " KB, " + (System.currentTimeMillis() - t0) + " ms)");
    }

    static byte[] scale(byte[] png, int size) throws Exception {
        BufferedImage src = ImageIO.read(new ByteArrayInputStream(png));
        BufferedImage dst = new BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB);
        java.awt.Graphics2D g = dst.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.drawImage(src, 0, 0, size, size, null);
        g.dispose();
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        ImageIO.write(dst, "png", bo);
        return bo.toByteArray();
    }
}
