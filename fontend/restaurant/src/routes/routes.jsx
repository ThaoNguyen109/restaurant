import { createBrowserRouter } from 'react-router-dom'
import Login from '../pages/auth/Login'
import AdminDashboard from '../pages/admin/AdminDashboard'
import UsersPage from '../pages/admin/UsersPage'
import EmployeesPage from '../pages/admin/EmployeesPage'
import OrdersPage from '../pages/admin/OrdersPage'
import InventoryPage from '../pages/admin/InventoryPage'
import MenuPage from '../pages/admin/MenuPage'
import ReportsPage from '../pages/admin/ReportsPage'
import SettingsPage from '../pages/admin/SettingsPage'
import TablesPage from '../pages/admin/TablesPage'
import ReservationsPage from '../pages/admin/ReservationsPage'
import PromotionsPage from '../pages/admin/PromotionsPage'
import CustomersPage from '../pages/admin/CustomersPage'
import AdminNotificationsPage from '../pages/admin/AdminNotificationsPage'
import ManagerDashboard from '../pages/manager/ManagerDashboard'
import StaffDashboard from '../pages/staff/StaffDashboard'
import KitchenPage from '../pages/staff/KitchenPage'
import CashierPage from '../pages/staff/CashierPage'
import CustomerPage from '../pages/customer/CustomerPage'
import CustomerMenuPage from '../pages/customer/CustomerMenuPage'
import CustomerReservationPage from '../pages/customer/CustomerReservationPage'
import CustomerOrderPage from '../pages/customer/CustomerOrderPage'
import CustomerAuthPage from '../pages/customer/CustomerAuthPage'
import CustomerProfilePage from '../pages/customer/CustomerProfilePage'
import StaffReservationsPage from '../pages/staff/StaffReservationsPage'
import VNPayReturnPage from '../pages/payment/VNPayReturnPage'
import ProtectedRoute from '../components/ProtectedRoute'

export const router = createBrowserRouter([
  // ── Trang đăng nhập (public) ──────────────────────────────────────
  {
    path: '/',
    element: <Login />,
  },

  // ── Kết quả thanh toán VNPay (public) ─────────────────────────────
  {
    path: '/payment/vnpay-return',
    element: <VNPayReturnPage />,
  },

  // ── Trang khách hàng (public – không cần đăng nhập) ──────────────
  {
    path: '/order',
    element: <CustomerOrderPage />,
  },
  {
    path: '/order/:tableId',
    element: <CustomerOrderPage />,
  },
  {
    path: '/customer/order',
    element: <CustomerOrderPage />,
  },
  {
    path: '/table/:tableId/order',
    element: <CustomerOrderPage />,
  },
  {
    path: '/menu',
    element: <CustomerMenuPage />,
  },
  {
    path: '/customer/menu',
    element: <CustomerMenuPage />,
  },
  {
    path: '/customer/reservation',
    element: <CustomerReservationPage />,
  },
  {
    path: '/reservation',
    element: <CustomerReservationPage />,
  },
  {
    path: '/customer',
    element: <CustomerPage />,
  },
  {
    path: '/customer/login',
    element: <CustomerAuthPage />,
  },
  {
    path: '/customer/register',
    element: <CustomerAuthPage />,
  },
  {
    path: '/customer/profile',
    element: <CustomerProfilePage />,
  },
  {
    path: '/customer/account',
    element: <CustomerProfilePage />,
  },

  // ── Admin (chỉ ADMIN) ─────────────────────────────────────────────
  {
    path: '/admin',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/users',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <UsersPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/employees',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <UsersPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/orders',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <OrdersPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/inventory',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <InventoryPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/menu',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <MenuPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/tables',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <TablesPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/reservations',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <ReservationsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/reports',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <AdminDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/settings',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN']}>
        <SettingsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/promotions',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
        <PromotionsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/customers',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
        <CustomersPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/admin/notifications',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
        <AdminNotificationsPage />
      </ProtectedRoute>
    ),
  },

  // ── Manager (ADMIN + MANAGER) ─────────────────────────────────────
  {
    path: '/manager',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER']}>
        <ManagerDashboard />
      </ProtectedRoute>
    ),
  },

  // ── Nhân viên phục vụ (ADMIN + MANAGER + WAITER + STAFF + RECEPTIONIST) ──
  {
    path: '/staff',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'WAITER', 'STAFF', 'RECEPTIONIST']}>
        <StaffDashboard />
      </ProtectedRoute>
    ),
  },
  {
    path: '/waiter',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'WAITER', 'STAFF', 'RECEPTIONIST']}>
        <StaffDashboard />
      </ProtectedRoute>
    ),
  },

  // ── Quản lý đặt bàn cho nhân viên (ADMIN + MANAGER + WAITER + STAFF + RECEPTIONIST) ──
  {
    path: '/staff/reservations',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'WAITER', 'STAFF', 'RECEPTIONIST']}>
        <StaffReservationsPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/reservations',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'WAITER', 'STAFF', 'RECEPTIONIST']}>
        <StaffReservationsPage />
      </ProtectedRoute>
    ),
  },

  // ── Bếp (ADMIN + MANAGER + KITCHEN + CHEF) ─────────────────────
  {
    path: '/kitchen',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'KITCHEN', 'CHEF']}>
        <KitchenPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/staff/kitchen',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'KITCHEN', 'CHEF']}>
        <KitchenPage />
      </ProtectedRoute>
    ),
  },

  // ── Thu ngân (ADMIN + MANAGER + CASHIER) ─────────────────────────
  {
    path: '/cashier',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'CASHIER']}>
        <CashierPage />
      </ProtectedRoute>
    ),
  },
  {
    path: '/staff/cashier',
    element: (
      <ProtectedRoute allowedRoles={['ADMIN', 'MANAGER', 'CASHIER']}>
        <CashierPage />
      </ProtectedRoute>
    ),
  },
])
