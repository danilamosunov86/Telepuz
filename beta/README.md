# Telepuz Beta

Keep feature work on beta. Do not push to main or deploy backend changes until the owner requests a combined release. For release, transfer the reviewed product changes only, excluding beta/ and .github/workflows/beta.yml. Run browser and Android checks.

Each beta push builds an isolated com.telepuz.beta APK with embedded web assets and a disposable test key. Uninstall only the older Beta before installing a newer beta. The live Supabase project is shared. Use test accounts. No production signing secrets are needed.
