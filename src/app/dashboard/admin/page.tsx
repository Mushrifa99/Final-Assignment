
import type { Metadata } from "next";
import type { RowDataPacket } from "mysql2";
import Link from "next/link";

import DashboardNav from "@/components/DashboardNav";
import AdminReviewActions from "@/components/AdminReviewActions";
import AdminServiceReviewActions from "@/components/AdminServiceReviewActions";
import AdminRoleActions from "@/components/AdminRoleActions";

import { requireRole } from "@/lib/roles";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Admin Dashboard | GreenMarket",
};

type PendingProduct = RowDataPacket & {
  id: number;
  seller_id: number;
  title: string;
  type: string;
  price: string | number;
  seller_name: string;
  created_at: Date;
};

type PendingRole = RowDataPacket & {
  id: number;
  name: string;
  email: string;
  role: string;
  created_at: Date;
};

type PendingService = RowDataPacket & {
  id: number;
  title: string;
  summary: string;
  seller_name: string;
  created_at: Date;
};

type PaymentRow = RowDataPacket & {
  order_number: string;
  buyer_name: string;
  provider: string;
  amount: string | number;
  currency: string;
  payment_status: string;
  order_status: string;
  provider_reference: string | null;
  provider_payment_id: string | null;
  created_at: Date;
};

type PasswordRequestCount = RowDataPacket & {
  total: number;
};

function formatDate(value: Date | string) {
  return new Date(value).toLocaleDateString("en", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function StatusLabel({ status }: { status: string }) {
  const normalized = status.toLowerCase();

  const color =
    normalized === "paid" || normalized === "approved"
      ? "#16a34a"
      : normalized === "failed" ||
          normalized === "rejected" ||
          normalized === "cancelled"
        ? "#dc2626"
        : normalized === "refunded"
          ? "#8b5cf6"
          : "#d97706";

  return (
    <span
      style={{
        display: "inline-block",
        padding: "5px 10px",
        borderRadius: "20px",
        fontSize: "12px",
        fontWeight: 700,
        background: `${color}18`,
        color,
        textTransform: "capitalize",
      }}
    >
      {status}
    </span>
  );
}

export default async function AdminDashboard() {
  const user = await requireRole("admin");
  const database = db();

  // Products awaiting approval
  const [products] = await database.execute<PendingProduct[]>(
    `SELECT
       p.id,
       p.seller_id,
       p.title,
       p.type,
       p.price,
       u.name AS seller_name,
       p.created_at
     FROM products p
     JOIN users u ON u.id = p.seller_id
     WHERE p.status = 'pending'
     ORDER BY p.created_at ASC`
  );

  // Services awaiting approval
  const [services] = await database.execute<PendingService[]>(
    `SELECT
       s.id,
       s.title,
       s.summary,
       u.name AS seller_name,
       s.created_at
     FROM services s
     JOIN users u ON u.id = s.seller_id
     WHERE s.status = 'pending'
     ORDER BY s.created_at ASC`
  );

  // Older pending seller requests
  const [roles] = await database.execute<PendingRole[]>(
    `SELECT
       ur.id,
       u.name,
       u.email,
       ur.role,
       ur.created_at
     FROM user_roles ur
     JOIN users u ON u.id = ur.user_id
     WHERE ur.status = 'pending'
       AND ur.role = 'seller'
     ORDER BY ur.created_at ASC`
  );

  // Recent payment gateway activity
  const [payments] = await database.execute<PaymentRow[]>(
    `SELECT
       o.order_number,
       u.name AS buyer_name,
       p.provider,
       p.amount,
       p.currency,
       p.status AS payment_status,
       o.status AS order_status,
       p.provider_reference,
       p.provider_payment_id,
       p.created_at
     FROM payments p
     JOIN orders o ON o.id = p.order_id
     JOIN users u ON u.id = o.buyer_id
     ORDER BY p.created_at DESC
     LIMIT 20`
  );

  // Pending password change requests
  const [passwordRequests] =
    await database.execute<PasswordRequestCount[]>(
      `SELECT COUNT(*) AS total
       FROM password_change_requests
       WHERE status = 'pending'`
    );

  const pendingPasswordRequests =
    Number(passwordRequests[0]?.total ?? 0);

  return (
    <div className="container dash">
      <DashboardNav
        active="/dashboard/admin"
        roles={user.roles}
      />

      <section>
        {/* Admin heading */}
        <div className="dash-heading">
          <div>
            <h1 style={{ fontSize: "2rem" }}>
              Admin Dashboard
            </h1>
            <p>
              Manage users, review marketplace listings,
              monitor buyer orders and track payment gateways.
            </p>
          </div>
        </div>

        {/* Password Change Requests */}
        <div className="panel">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "15px",
              flexWrap: "wrap",
            }}
          >
            <div>
              <h3>Password Change Requests</h3>
              <p>
                Review and approve or reject user password change requests.
              </p>
            </div>

            <Link
              href="/dashboard/admin/password-requests"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                padding: "11px 18px",
                borderRadius: "8px",
                background: "#16a34a",
                color: "#ffffff",
                fontWeight: 700,
                textDecoration: "none",
              }}
            >
              View Requests

              <span
                style={{
                  minWidth: "24px",
                  height: "24px",
                  padding: "0 7px",
                  borderRadius: "20px",
                  background: "#ffffff",
                  color: "#15803d",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "12px",
                  fontWeight: 800,
                }}
              >
                {pendingPasswordRequests}
              </span>
            </Link>
          </div>
        </div>

        {/* Dashboard statistics */}
        <div className="stats">
          <div className="stat">
            <span>Products Awaiting Review</span>
            <strong>{products.length}</strong>
          </div>

          <div className="stat">
            <span>Services Awaiting Review</span>
            <strong>{services.length}</strong>
          </div>

          <div className="stat">
            <span>Pending Seller Requests</span>
            <strong>{roles.length}</strong>
          </div>

          <div className="stat">
            <span>Recent Payments</span>
            <strong>{payments.length}</strong>
          </div>
        </div>

        {/* RECENT PAYMENT ACTIVITY */}
        <div className="panel">
          <h3>Recent Payment Activity</h3>

          <p>
            Monitor all buyer payments, gateway transactions,
            payment verification and order confirmation.
          </p>

          {payments.length === 0 ? (
            <p>No payment records found.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Order Number</th>
                    <th>Buyer</th>
                    <th>Gateway</th>
                    <th>Amount</th>
                    <th>Payment Status</th>
                    <th>Order Status</th>
                    <th>Transaction ID</th>
                    <th>Date</th>
                  </tr>
                </thead>

                <tbody>
                  {payments.map((payment, index) => (
                    <tr
                      key={`${payment.order_number}-${index}`}
                    >
                      <td>{payment.order_number}</td>
                      <td>{payment.buyer_name}</td>
                      <td>{payment.provider.toUpperCase()}</td>
                      <td>
                        {payment.currency}{" "}
                        {Number(payment.amount).toFixed(2)}
                      </td>
                      <td>
                        <StatusLabel status={payment.payment_status} />
                      </td>
                      <td>
                        <StatusLabel status={payment.order_status} />
                      </td>
                      <td>
                        {payment.provider_payment_id ||
                          payment.provider_reference ||
                          "Not available"}
                      </td>
                      <td>{formatDate(payment.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SELLER REQUESTS */}
        {roles.length > 0 && (
          <div className="panel">
            <h3>Older Pending Seller Requests</h3>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Request Date</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {roles.map((role) => (
                    <tr key={role.id}>
                      <td>{role.id}</td>
                      <td>{role.name}</td>
                      <td>{role.email}</td>
                      <td>{role.role}</td>
                      <td>{formatDate(role.created_at)}</td>
                      <td>
                        <AdminRoleActions roleId={role.id} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SERVICES AWAITING APPROVAL */}
        <div className="panel">
          <h3>Services Awaiting Approval</h3>

          {services.length === 0 ? (
            <p>No services are waiting for approval.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Service ID</th>
                    <th>Title</th>
                    <th>Seller</th>
                    <th>Summary</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {services.map((service) => (
                    <tr key={service.id}>
                      <td>{service.id}</td>
                      <td>{service.title}</td>
                      <td>{service.seller_name}</td>
                      <td>{service.summary}</td>
                      <td>{formatDate(service.created_at)}</td>
                      <td>
                        <AdminServiceReviewActions
                          serviceId={service.id}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* PRODUCTS AWAITING APPROVAL */}
        <div className="panel">
          <h3>Products Awaiting Approval</h3>

          {products.length === 0 ? (
            <p>No products are waiting for approval.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Product ID</th>
                    <th>Title</th>
                    <th>Seller ID</th>
                    <th>Seller Name</th>
                    <th>Type</th>
                    <th>Price</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>

                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>{product.id}</td>
                      <td>{product.title}</td>
                      <td>{product.seller_id}</td>
                      <td>{product.seller_name}</td>
                      <td>{product.type}</td>
                      <td>
                        {Number(product.price).toFixed(2)}
                      </td>
                      <td>{formatDate(product.created_at)}</td>
                      <td>
                        <AdminReviewActions
                          productId={product.id}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
