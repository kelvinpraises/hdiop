import { useNavigate } from "@tanstack/react-router";
import { usePrivy } from "@privy-io/react-auth";

export function useLogout() {
  const { logout } = usePrivy();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate({ to: "/" });
  };

  return handleLogout;
}
