using Microsoft.IdentityModel.Tokens;
using Org.BouncyCastle.Crypto.Parameters;
using Org.BouncyCastle.Crypto.Signers;

namespace InterviewPrep.Api.Users;

/// <summary>Lets .NET's token validation verify EdDSA (Ed25519) signatures, which Neon Auth uses and .NET does not support.</summary>
public sealed class Ed25519CryptoProvider : ICryptoProvider
{
    public const string Algorithm = "EdDSA";

    public bool IsSupportedAlgorithm(string algorithm, params object[] args) =>
        algorithm == Algorithm && args.Length > 0 && args[0] is JsonWebKey { Kty: "OKP", Crv: "Ed25519" };

    public object Create(string algorithm, params object[] args) => new Verifier((JsonWebKey)args[0]);

    public void Release(object cryptoInstance) => (cryptoInstance as IDisposable)?.Dispose();

    private sealed class Verifier(JsonWebKey key) : SignatureProvider(key, Ed25519CryptoProvider.Algorithm)
    {
        private readonly Ed25519PublicKeyParameters _publicKey = new(Base64UrlEncoder.DecodeBytes(key.X));

        public override bool Verify(byte[] input, byte[] signature) => Verify(input, 0, input.Length, signature, 0, signature.Length);

        public override bool Verify(byte[] input, int inputOffset, int inputLength, byte[] signature, int signatureOffset, int signatureLength)
        {
            if (signatureLength != Ed25519PrivateKeyParameters.SignatureSize) return false;
            var signer = new Ed25519Signer();
            signer.Init(false, _publicKey);
            signer.BlockUpdate(input, inputOffset, inputLength);
            return signer.VerifySignature(signature.AsSpan(signatureOffset, signatureLength).ToArray());
        }

        public override byte[] Sign(byte[] input) => throw new NotSupportedException("This provider only verifies.");

        protected override void Dispose(bool disposing) { }
    }
}
