import { toast as gooeyToast, mountToaster } from "gooey-toast";

let mounted = false;

export function initToasts() {
  if (mounted) return;

  mountToaster({
    position: "top-center",
    options: {
      duration: 3000,
      timeoutIndicator: true,
      fill: "#171717",
      roundness: 18
    }
  });

  mounted = true;
}

export function toast(message, kind = "success") {
  if (!mounted) initToasts();

  const text = String(message ?? "");

  const options = {
    description: text,
    duration: kind === "error" ? 4200 : 2800,
    fill: "#171717",
    roundness: 18,
    timeoutIndicator: true
  };

  switch (kind) {
    case "error":
      gooeyToast.error({ title: "Error", ...options });
      break;

    case "warning":
      gooeyToast.warning({ title: "Warning", ...options });
      break;

    case "info":
      gooeyToast.info({ title: "Information", ...options });
      break;

    default:
      gooeyToast.success({ title: "Success", ...options });
      break;
  }
}
