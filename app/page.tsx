import { auth, signIn, signOut } from "@/auth";
import Chat from "./Chat";

export default async function Page() {
  const session = await auth();

  if (!session?.user) {
    return (
      <div className="login">
        <h1>Student Assistant</h1>
        <p>Sign in to upload your notes and ask questions.</p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button type="submit" className="send big">
            Continue with Google
          </button>
        </form>
      </div>
    );
  }

  return (
    <Chat
      name={session.user.name ?? session.user.email ?? "Student"}
      signOutAction={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    />
  );
}