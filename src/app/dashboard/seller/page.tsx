import type { Metadata } from "next";
import DashboardNav from "@/components/DashboardNav";
import { requireRole } from "@/lib/roles";
import SellerProductForm from "@/components/SellerProductForm";
import SellerServiceForm from "@/components/SellerServiceForm";
import SellerProductsManager from "@/components/SellerProductsManager";
import SellerServicesManager from "@/components/SellerServicesManager";

import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2";

export const metadata: Metadata = {
  title: "Seller dashboard",
};

export default async function SellerDashboard() {
  const user = await requireRole("seller");

  const [listingRows] = await db().execute<
    (RowDataPacket & {
      total: number;
      pending: number;
    })[]
  >(
    `SELECT COUNT(*) AS total,
            SUM(status = 'pending') AS pending
     FROM products
     WHERE seller_id = ?`,
    [user.id],
  );

  const [earningRows] = await db().execute<
    (RowDataPacket & {
      gross: string;
      commission: string;
      net: string;
    })[]
  >(
    `SELECT
       COALESCE(SUM(gross_amount), 0) AS gross,
       COALESCE(SUM(commission_amount), 0) AS commission,
       COALESCE(SUM(net_amount), 0) AS net
     FROM seller_earnings
     WHERE seller_id = ?`,
    [user.id],
  );

  const [paymentRows] = await db().execute<
    (RowDataPacket & {
      order_number: string;
      item_title: string;
      item_amount: string;
      provider: string;
      currency: string;
      payment_status: string;
      created_at: Date;
    })[]
  >(
    `SELECT
       o.order_number,
       oi.item_title,
       oi.price AS item_amount,
       p.provider,
       p.currency,
       p.status AS payment_status,
       p.created_at
     FROM order_items oi
     JOIN orders o ON o.id = oi.order_id
     JOIN payments p ON p.order_id = o.id
     WHERE oi.seller_id = ?
     ORDER BY p.created_at DESC
     LIMIT 10`,
    [user.id],
  );

  const listing = listingRows[0];
  const earning = earningRows[0];

  return (
    <div className="container dash">
      <DashboardNav active="/dashboard/seller" roles={user.roles} />

      <section>
        <div className="dash-heading">
          <div>
            <h1 style={{ fontSize: "2rem" }}>Seller dashboard</h1>
            <p>Publish digital products after admin review.</p>
          </div>
        </div>

        <div className="stats">
          <div className="stat">
            <span>Listings</span>
            <strong>{listing?.total ?? 0}</strong>
          </div>

          <div className="stat">
            <span>Pending Review</span>
            <strong>{listing?.pending ?? 0}</strong>
          </div>

          <div className="stat">
            <span>Gross Sales</span>
            <strong>{Number(earning?.gross ?? 0).toFixed(2)}</strong>
          </div>

          <div className="stat">
            <span>Platform Commission</span>
            <strong>{Number(earning?.commission ?? 0).toFixed(2)}</strong>
          </div>

          <div className="stat">
            <span>Your Earnings</span>
            <strong>{Number(earning?.net ?? 0).toFixed(2)}</strong>
          </div>
        </div>

        {/* Existing upload forms */}
        <SellerProductForm />

        <SellerProductsManager />

        <SellerServiceForm />

        <SellerServicesManager />

        <div className="panel">
          <h3>Payment History</h3>

          <p className="muted">
            Payment records for your sold products and services.
          </p>

          {paymentRows.length === 0 ? (
            <p>No payment records yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Item</th>
                    <th>Amount</th>
                    <th>Gateway</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {paymentRows.map((row, i) => (
                    <tr key={`${row.order_number}-${i}`}>
                      <td>{row.order_number}</td>
                      <td>{row.item_title}</td>

                      <td>
                        {row.currency} {Number(row.item_amount).toFixed(2)}
                      </td>

                      <td>{row.provider}</td>
                      <td>{row.payment_status}</td>

                      <td>{new Date(row.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="panel">
          <h3>Publishing process</h3>
          <p>
            New listings are saved as <strong>Pending</strong>. An admin reviews
            the title, description, image and digital file before approving
            publication.
          </p>
        </div>
      </section>
    </div>
  );
}
