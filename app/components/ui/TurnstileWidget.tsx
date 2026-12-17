import { Box } from "@chakra-ui/react";
import { useEffect, useRef, useState } from "react";
import { hasTurnstileToken, mountTurnstile } from "~/lib/turnstile";

// Turnstile adds the hidden `cf-turnstile-response` field to the enclosing <form>. The form is a
// native POST, so a submit without that token is stopped here with a visible message instead of
// round-tripping to a server rejection.
export function TurnstileWidget(): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const [needsCheck, setNeedsCheck] = useState(false);

  useEffect(() => {
    const container = ref.current!;
    const widget = mountTurnstile(container, import.meta.env.VITE_TURNSTILE_SITE_KEY);
    const form = container.closest("form");
    const onSubmit = (event: SubmitEvent) => {
      const solved = hasTurnstileToken(Object.fromEntries(new FormData(form!)));
      setNeedsCheck(!solved);
      if (!solved) event.preventDefault();
    };
    form?.addEventListener("submit", onSubmit);
    return () => {
      form?.removeEventListener("submit", onSubmit);
      widget.unmount();
    };
  }, []);

  return (
    <>
      <div ref={ref} />
      {needsCheck && (
        <Box role="alert" p={4} bg="red.50" border="1px solid" borderColor="red.300" color="red.800">
          Please complete the verification check, then send your inquiry again.
        </Box>
      )}
    </>
  );
}
