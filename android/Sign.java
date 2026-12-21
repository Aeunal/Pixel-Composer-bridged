import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.*;
import java.nio.file.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.List;

/** Offline signing for aligned builds from Actions. No key or password goes into the repo. */
class Sign {
    public static void main(String[] args) throws Exception {
        if (args.length != 3 && args.length != 5) throw new IllegalArgumentException("Expected unsigned.bin, key.p12, output.apk");
        char[] password = System.getenv("MOBILE_STORE_PASSWORD").toCharArray();
        KeyStore store = KeyStore.getInstance("PKCS12");
        try (InputStream in = Files.newInputStream(Path.of(args[1]))) {store.load(in,password);}
        PrivateKey key = (PrivateKey)store.getKey("mobile",password);
        X509Certificate cert = (X509Certificate)store.getCertificate("mobile");
        if (args.length == 5) {
            String fingerprint = java.util.HexFormat.of().formatHex(
                MessageDigest.getInstance("SHA-256").digest(cert.getEncoded()));
            if (!fingerprint.equals(args[3])) throw new SecurityException("Unexpected release certificate");
            var previous = new ApkVerifier.Builder(new File(args[4])).build().verify();
            if (!previous.isVerified() || !previous.getSignerCertificates().equals(List.of(cert)))
                throw new SecurityException("The installed release has a different signer");
            System.out.println("Verified previous APK and pinned release certificate " + fingerprint);
        }
        var signer = new ApkSigner.SignerConfig.Builder("mobile",key,List.of(cert)).build();
        File apk = new File(args[2]);
        new ApkSigner.Builder(List.of(signer)).setInputApk(new File(args[0]))
            .setOutputApk(apk).setV1SigningEnabled(false).setV2SigningEnabled(true)
            .setV3SigningEnabled(true).setV4SigningEnabled(false).build().sign();
        var result = new ApkVerifier.Builder(apk).build().verify();
        if (!result.isVerified() || !result.isVerifiedUsingV2Scheme() || !result.isVerifiedUsingV3Scheme()
            || !result.getSignerCertificates().contains(cert)) throw new IOException("Signature verification failed");
        System.out.println("Verified APK signatures v2 + v3");
    }
}
