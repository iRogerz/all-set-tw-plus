import { DurableObject } from "cloudflare:workers";
import { proxyCryptoEgress } from "./crypto-egress";

export class CryptoEgress extends DurableObject {
  fetch(request: Request) {
    return proxyCryptoEgress(request);
  }
}
