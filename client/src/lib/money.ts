import type { Ledger } from "@shared/ledger";
import { formatMoney, regions } from "@shared/regions";
import { queryClient } from "./queryClient";

export const walletRegion = () => queryClient.getQueryData<Ledger>(["/api/ledger"])?.region ?? "US";
export const walletCurrency = () => regions[walletRegion()].currency;
export const formatCurrency = (amount:number) => formatMoney(amount,walletRegion());
