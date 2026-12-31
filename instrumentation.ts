export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startAutopilot } = await import("./lib/agent");
    const { startHomeAssistant } = await import("./lib/home/home-assistant");
    startHomeAssistant();
    startAutopilot();
  }
}
