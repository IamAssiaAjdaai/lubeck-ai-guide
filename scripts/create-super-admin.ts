import { loadDatabaseEnvironment } from "@/db/loadEnvironment";

loadDatabaseEnvironment();

async function main() {
  const [
    { closeDb },
    {
      createSuperAdmin,
      readSuperAdminBootstrapInput,
      SuperAdminBootstrapError,
    },
  ] = await Promise.all([
    import("@/db/client"),
    import("@/lib/admin/bootstrap.server"),
  ]);

  try {
    const result = await createSuperAdmin(
      readSuperAdminBootstrapInput(),
    );
    console.log(
      result.status === "created"
        ? "Created active global CITYWALK super admin."
        : result.status === "verified_existing"
          ? "Verified the email of the existing active global CITYWALK super admin; it can now sign in."
          : "The active global CITYWALK super admin is already configured.",
    );
  } catch (error) {
    console.error(
      error instanceof SuperAdminBootstrapError
        ? error.message
        : "Super-admin bootstrap failed. Check the server environment, migration, and database availability.",
    );
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

void main();
