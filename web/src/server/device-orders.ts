import { cookies } from "next/headers";

// Les commandes passées sur cet appareil, gardées dans un cookie httpOnly :
// chaque entrée est « idCommande.codeSecret ». Le serveur vérifie chaque code
// secret contre son empreinte en base, un cookie modifié ne donne accès à rien.

const COOKIE = "onva_orders";
const MAX = 30;

export type DeviceOrder = { orderId: string; token: string };

export async function readDeviceOrders(): Promise<DeviceOrder[]> {
  const raw = (await cookies()).get(COOKIE)?.value ?? "";
  return raw
    .split("~")
    .map((entry) => {
      const [orderId, token] = entry.split(".");
      return orderId && token ? { orderId, token } : null;
    })
    .filter((x): x is DeviceOrder => x !== null);
}

export async function rememberDeviceOrder(order: DeviceOrder) {
  const current = (await readDeviceOrders()).filter((o) => o.orderId !== order.orderId);
  const next = [order, ...current].slice(0, MAX);
  (await cookies()).set(COOKIE, next.map((o) => `${o.orderId}.${o.token}`).join("~"), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
