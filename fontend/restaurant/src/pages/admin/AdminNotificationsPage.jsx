import AdminLayout from '../../components/admin/AdminLayout'
import NotificationManagementPanel from '../../components/common/NotificationManagementPanel'

function AdminNotificationsPage() {
  return (
    <AdminLayout
      title="Quản lý thông báo"
      subtitle="Gửi thông báo tới khách hàng qua Email hoặc In-App và theo dõi lịch sử"
    >
      <NotificationManagementPanel />
    </AdminLayout>
  )
}

export default AdminNotificationsPage
