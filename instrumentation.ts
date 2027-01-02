export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkHomeAssistantSettings } = await import("./lib/home/home-assistant");
    const { ownerHome } = await import("./lib/home/store");
    const { startAutopilot } = await import("./lib/agent");
    checkHomeAssistantSettings();
    // Opening the owner's home connects it to Home Assistant. Otherwise that waits for the owner to sign in.
    ownerHome().catch(error => console.error("[pigeon] Could not open the owner's home yet.", error.code ?? error));
    startAutopilot();
  }
}
