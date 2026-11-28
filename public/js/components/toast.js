import { toast as gooeyToast, mountToaster } from "gooey-toast";

let initialized = false;

export function initToasts() {
  if (initialized) return;

  mountToaster({
    position: "top-center",
    options: {
      duration: 3000,
      timeoutIndicator: true,
      fill: "#171717",
      roundness: 18
    }
  });

  initialized = true;
}

export function toast(message, kind = "success") {
  if (!initialized) initToasts();

  const options = {
    title: {
      success: "Success",
      error: "Error",
      warning: "Warning",
      info: "Information"
    }[kind] || "Notification",
    description: String(message),
    duration: kind === "error" ? 4200 : 2800,
    fill: "#171717",
    roundness: 18,
    timeoutIndicator: true
  };

  if (kind === "error") {
    gooeyToast.error(options);
  } else if (kind === "warning") {
    gooeyToast.warning(options);
  } else if (kind === "info") {
    gooeyToast.info(options);
  } else {
    gooeyToast.success(options);
  }
}
