import { useGoogleLogin } from "@react-oauth/google";
import { FaGoogle } from "react-icons/fa";

interface GoogleConfirmButtonProps {
  label: string;
  disabled?: boolean;
  /** A fresh Google access token; the server checks it's this account's Google sign-in. */
  onToken: (accessToken: string) => void;
  onError: (message: string) => void;
}

// Only rendered when GOOGLE_SIGN_IN_ON: useGoogleLogin needs the provider.
export const GoogleConfirmButton = ({ label, disabled, onToken, onError }: GoogleConfirmButtonProps) => {
  const signIn = useGoogleLogin({
    onSuccess: (response) =>
      response.access_token ? onToken(response.access_token) : onError("Google didn't confirm it. Please try again."),
    onError: () => onError("Google didn't confirm it. Please try again."),
    onNonOAuthError: () => undefined, // the Google window was closed
  });
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => signIn()}
      className="flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-[#CDCED1] bg-white text-base font-semibold text-[#181818] hover:bg-[#F4F6FA] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <FaGoogle aria-hidden className="text-[#023E8A]" />
      {label}
    </button>
  );
};
