
import type { Metadata } from "next";
import Link from "next/link";
import type { RowDataPacket } from "mysql2";

import DashboardNav from "@/components/DashboardNav";
import { requireRole } from "@/lib/roles";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Buyer Dashboard | GreenMarket",
};

type StatsRow = RowDataPacket & {
  total_spent: string | number;
  purchases: number;
  active_orders: number;
};

type PaymentRow = RowDataPacket & {
  order_number: string;
  item_titles: string | null;
  amount: string | number;
  currency: string;
  provider: string;
  payment_status: string;
  created_at: Date | string;
};

function formatDate(value: Date | string) {
  return new Date(value).toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default async function BuyerDashboard() {
  const user = await requireRole("buyer");

  // Marketplace purchase statistics
  const [statsRows] = await db().execute<StatsRow[]>(
    `SELECT
       (
         SELECT COALESCE(SUM(total), 0)
         FROM orders
         WHERE buyer_id = ?
           AND status = 'paid'
       ) AS total_spent,

       (
         SELECT COUNT(*)
         FROM orders
         WHERE buyer_id = ?
           AND status = 'paid'
       ) AS purchases,

       (
         SELECT COUNT(*)
         FROM orders
         WHERE buyer_id = ?
           AND status = 'pending'
       ) AS active_orders`,
    [user.id, user.id, user.id]
  );

  // Recent payment history
  const [paymentRows] = await db().execute<PaymentRow[]>(
    `SELECT
       o.order_number,
       GROUP_CONCAT(
         DISTINCT oi.item_title
         ORDER BY oi.id
         SEPARATOR ', '
       ) AS item_titles,
       p.amount,
       p.currency,
       p.provider,
       p.status AS payment_status,
       p.created_at
     FROM payments p
     JOIN orders o ON o.id = p.order_id
     LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE o.buyer_id = ?
     GROUP BY
       p.id,
       o.order_number,
       p.amount,
       p.currency,
       p.provider,
       p.status,
       p.created_at
     ORDER BY p.created_at DESC
     LIMIT 10`,
    [user.id]
  );

  const stats = statsRows[0];

  return (
    <main className="container dash">
      <DashboardNav
        active="/dashboard/buyer"
        roles={user.roles}
      />

      <section>
        {/* Welcome heading */}
        <div className="dash-heading">
          <div>
            <h1 style={{ fontSize: "2rem" }}>
              Welcome, {user.name}
            </h1>
            <p>
              Manage your digital purchases, orders and payments.
            </p>
          </div>
        </div>

        {/* Buyer statistics */}
        <div className="stats">
          <div className="stat">
            <span>Total Spent</span>
            <strong>
              LKR {Number(stats?.total_spent ?? 0).toFixed(2)}
            </strong>
          </div>

          <div className="stat">
            <span>My Purchases</span>
            <strong>{stats?.purchases ?? 0}</strong>
          </div>

          <div className="stat">
            <span>Pending Orders</span>
            <strong>{stats?.active_orders ?? 0}</strong>
          </div>
        </div>

        {/* Payment history */}
        <div className="panel">
          <h2>Payment History</h2>
          <p className="muted">
            View your recent purchases and payment status.
          </p>

          {paymentRows.length === 0 ? (
            <div className="empty-state">
              <h3>No payment records yet</h3>
              <p>
                Your purchase and payment information will appear here.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Items</th>
                    <th>Amount</th>
                    <th>Method</th>
                    <th>Status</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {paymentRows.map((payment, index) => (
                    <tr key={`${payment.order_number}-${index}`}>
                      <td>{payment.order_number}</td>
                      <td>
                        {payment.item_titles || "Digital purchase"}
                      </td>
                      <td>
                        {payment.currency}{" "}
                        {Number(payment.amount).toFixed(2)}
                      </td>
                      <td>{payment.provider}</td>
                      <td>{payment.payment_status}</td>
                      <td>{formatDate(payment.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Marketplace shortcuts */}
        <div className="dashboard-tiles">
          <Link className="panel" href="/marketplace">
            <h3>Explore Digital Products</h3>
            <p>
              Discover ebooks, AI prompts, templates and digital resources.
            </p>
            <span className="btn btn-primary btn-sm">
              Browse Products
            </span>
          </Link>

          <Link className="panel" href="/services">
            <h3>Find Digital Services</h3>
            <p>
              Discover web development, graphic design and other professional services.
            </p>
            <span className="btn btn-primary btn-sm">
              Browse Services
            </span>
          </Link>

          <Link className="panel" href="/courses">
            <h3>Explore Online Courses</h3>
            <p>
              Browse available courses and enroll when you are ready to learn.
            </p>
            <span className="btn btn-primary btn-sm">
              Browse Courses
            </span>
          </Link>
        </div>
      </section>
    </main>
  );
}
