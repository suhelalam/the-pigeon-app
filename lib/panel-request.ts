/** Stops other websites open on this network from sending commands through someone's browser. */
export function fromPanel(request: Request) {
  const origin = request.headers.get("origin");
  try {
    return !!origin && new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export const refused = () => Response.json({ ok: false, message: "Not allowed." }, { status: 403 });
export const badRequest = () => Response.json({ ok: false, message: "That request wasn’t understood." }, { status: 400 });
