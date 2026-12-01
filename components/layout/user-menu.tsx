import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logout } from "@/lib/actions/auth";
import { getCurrentUser } from "@/lib/auth/dal";

/**
 * Sign-in status and logout button. Reads the session (request-time data), so
 * render it inside a Suspense boundary.
 */
export async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return null;
  }

  return (
    <div className="mt-8 border-t pt-4 md:absolute md:inset-x-5 md:bottom-5">
      <p className="mb-2 truncate text-xs text-muted-foreground">
        {user.username ? (
          <>
            Signed in as <span className="font-medium">{user.username}</span>
          </>
        ) : (
          "Signed in"
        )}
      </p>
      <form action={logout}>
        <Button
          className="w-full justify-start"
          size="sm"
          type="submit"
          variant="ghost"
        >
          <LogOut />
          Log out
        </Button>
      </form>
    </div>
  );
}
