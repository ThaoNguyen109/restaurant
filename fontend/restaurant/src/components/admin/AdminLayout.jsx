import '../../styles/design-system.css';
import '../../styles/components/AdminLayout.css';
import '../../styles/pages/admin/AdminPages.css';
import { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import NotificationBell from '../common/NotificationBell';
import { getFullName, getRole, getUsername, logout } from '../../utils/auth';

const SIDEBAR_STORAGE_KEY = 'admin_sidebar_collapsed';

const MENU_GROUPS = [
  {
    groupLabel: 'Tổng quan',
    items: [
      {
        key: 'dashboard',
        label: 'Báo cáo thống kê',
        path: '/admin',
        matchPaths: ['/admin', '/admin/reports'],
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="20" x2="18" y2="10" />
            <line x1="12" y1="20" x2="12" y2="4" />
            <line x1="6" y1="20" x2="6" y2="14" />
          </svg>
        ),
      },
    ],
  },
  {
    groupLabel: 'Vận hành nhà hàng',
    items: [
      {
        key: 'orders',
        label: 'Đơn hàng',
        path: '/admin/orders',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <path d="M16 10a4 4 0 0 1-8 0" />
          </svg>
        ),
      },
      {
        key: 'tables',
        label: 'Quản lý bàn',
        path: '/admin/tables',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="4" width="16" height="12" rx="2" />
            <line x1="6" y1="16" x2="6" y2="20" />
            <line x1="18" y1="16" x2="18" y2="20" />
            <line x1="4" y1="10" x2="20" y2="10" />
          </svg>
        ),
      },
      {
        key: 'reservations',
        label: 'Quản lý đặt bàn',
        path: '/admin/reservations',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        ),
      },
    ],
  },
  {
    groupLabel: 'Thực đơn',
    items: [
      {
        key: 'menu',
        label: 'Thực đơn',
        path: '/admin/menu',
        matchPaths: ['/admin/menu'],
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8h1a4 4 0 0 1 0 8h-1" />
            <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z" />
            <line x1="6" y1="1" x2="6" y2="4" />
            <line x1="10" y1="1" x2="10" y2="4" />
            <line x1="14" y1="1" x2="14" y2="4" />
          </svg>
        ),
        children: [
          {
            key: 'menu-categories',
            label: 'Quản lý danh mục',
            path: '/admin/menu?tab=categories',
            tabValue: 'categories',
          },
          {
            key: 'menu-items',
            label: 'Quản lý món ăn',
            path: '/admin/menu?tab=items',
            tabValue: 'items',
            isDefault: true,
          },
          {
            key: 'menu-combos',
            label: 'Quản lý Combo',
            path: '/admin/menu?tab=combos',
            tabValue: 'combos',
          },
        ],
      },
    ],
  },
  {
    groupLabel: 'Khách hàng & Tiếp thị',
    items: [
      {
        key: 'customers',
        label: 'Quản lý khách hàng',
        path: '/admin/customers',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        key: 'promotions',
        label: 'Khuyến mãi & Voucher',
        path: '/admin/promotions',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
            <line x1="7" y1="7" x2="7.01" y2="7" />
          </svg>
        ),
      },
    ],
  },
  {
    groupLabel: 'Hệ thống',
    items: [
      {
        key: 'users',
        label: 'Quản lý tài khoản',
        path: '/admin/users',
        matchPaths: ['/admin/users', '/admin/employees'],
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
        children: [
          {
            key: 'users-staff',
            label: 'Tài khoản nhân sự',
            path: '/admin/users?tab=staff',
            tabValue: 'staff',
            isDefault: true,
          },
          {
            key: 'users-customer',
            label: 'Tài khoản khách hàng',
            path: '/admin/users?tab=customer',
            tabValue: 'customer',
          },
        ],
      },
      {
        key: 'notifications',
        label: 'Quản lý thông báo',
        path: '/admin/notifications',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        ),
      },
      {
        key: 'settings',
        label: 'Cài đặt',
        path: '/admin/settings',
        icon: (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        ),
      },
    ],
  },
];

const ALL_MENU_ITEMS = MENU_GROUPS.flatMap((group) => group.items);

function AdminLayout({ title, subtitle, actions, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const accountMenuRef = useRef(null);

  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const displayName = getFullName() || getUsername() || 'Quản lý';
  const displayRole = getRole() || 'ADMIN';
  const avatarInitials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'AD';

  const isParentPathMatch = (item) => {
    if (item.matchPaths) {
      return item.matchPaths.includes(location.pathname);
    }
    return location.pathname === item.path;
  };

  const isChildActive = (parentItem, child) => {
    if (!isParentPathMatch(parentItem)) return false;
    const params = new URLSearchParams(location.search);
    const currentTab = params.get('tab');
    if (currentTab) {
      return currentTab.toLowerCase() === child.tabValue.toLowerCase();
    }
    return Boolean(child.isDefault);
  };

  const activeGroup = MENU_GROUPS.find((g) => g.items.some((item) => isParentPathMatch(item)));
  const activeItem = ALL_MENU_ITEMS.find((item) => isParentPathMatch(item));

  const [openMenus, setOpenMenus] = useState(() => {
    const initial = {};
    ALL_MENU_ITEMS.forEach((item) => {
      if (item.children && isParentPathMatch(item)) {
        initial[item.key] = true;
      }
    });
    return initial;
  });

  useEffect(() => {
    ALL_MENU_ITEMS.forEach((item) => {
      if (item.children && isParentPathMatch(item)) {
        setOpenMenus((prev) => (prev[item.key] ? prev : { ...prev, [item.key]: true }));
      }
    });
    setMobileOpen(false);
    setAccountMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [accountMenuOpen]);

  useEffect(() => {
    const handleMouseDown = (e) => {
      if (e.button === 1) e.preventDefault();
    };
    window.addEventListener('mousedown', handleMouseDown);
    return () => window.removeEventListener('mousedown', handleMouseDown);
  }, []);

  const toggleCollapsed = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const toggleSubmenu = (key) => {
    setOpenMenus((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleNavigate = (path) => {
    navigate(path);
    setMobileOpen(false);
    setAccountMenuOpen(false);
  };

  const layoutClassName = [
    'admin-layout',
    isCollapsed ? 'admin-layout--collapsed' : '',
    mobileOpen ? 'admin-layout--mobile-open' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={layoutClassName}>
      {mobileOpen && (
        <div
          className="admin-layout__backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* 1. SIDEBAR */}
      <aside className="admin-layout__sidebar">
        <div className="admin-layout__brand">
          <div className="admin-layout__brand-left" onClick={() => handleNavigate('/admin')}>
            <div className="admin-layout__brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 5C13.5 9.5 13 14 16 18.5C19 14 18.5 9.5 16 5Z" />
                <path d="M16 18.5C11.5 16.5 8 12.5 7.5 8C11.5 8.5 14.5 11.5 16 18.5Z" />
                <path d="M16 18.5C20.5 16.5 24 12.5 24.5 8C20.5 8.5 17.5 11.5 16 18.5Z" />
                <path d="M16 18.5C10.5 18.5 6 16.5 4 13.5C7 12.5 11 13.5 16 18.5Z" />
                <path d="M16 18.5C21.5 18.5 26 16.5 28 13.5C25 12.5 21 13.5 16 18.5Z" />
                <path d="M15 24C11.5 20.5 7 19.5 4 20.5C5.5 24 10 25.7 15 24Z" stroke="#285943" />
                <path d="M17 24C20.5 20.5 25 19.5 28 20.5C26.5 24 22 25.7 17 24Z" stroke="#285943" />
                <path d="M16 18.5V25" stroke="#285943" />
                <path d="M8 23.5C10.5 25.2 13.2 26 16 26C18.8 26 21.5 25.2 24 23.5" stroke="#285943" />
              </svg>
            </div>
            <div className="admin-layout__brand-text">
              <h2>Lotus Admin</h2>
              <p>Nhà Hàng Hoa Sen</p>
            </div>
          </div>

          <button
            type="button"
            className="admin-layout__collapse-btn"
            onClick={toggleCollapsed}
            title={isCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
            aria-label={isCollapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        </div>

        <nav className="admin-layout__nav" aria-label="Sidebar menu">
          {MENU_GROUPS.map((group) => (
            <div key={group.groupLabel} className="admin-layout__nav-section">
              <div className="admin-layout__nav-section-title">{group.groupLabel}</div>

              {group.items.map((item) => {
                const hasChildren = Array.isArray(item.children) && item.children.length > 0;
                const isMatched = isParentPathMatch(item);
                const isOpen = Boolean(openMenus[item.key]);

                if (!hasChildren) {
                  return (
                    <button
                      key={item.key}
                      type="button"
                      title={isCollapsed ? item.label : undefined}
                      className={`admin-layout__nav-item ${isMatched ? 'active' : ''}`}
                      onClick={() => handleNavigate(item.path)}
                    >
                      <span className="nav-icon">{item.icon}</span>
                      <span className="nav-label">{item.label}</span>
                    </button>
                  );
                }

                return (
                  <div
                    key={item.key}
                    className={`admin-layout__nav-group ${isOpen ? 'is-open' : ''} ${isMatched ? 'has-active-child' : ''}`}
                  >
                    <button
                      type="button"
                      title={isCollapsed ? item.label : undefined}
                      className={`admin-layout__nav-parent ${isMatched ? 'active-parent' : ''}`}
                      aria-expanded={isOpen}
                      onClick={() => {
                        if (isCollapsed) {
                          handleNavigate(item.path);
                        } else {
                          toggleSubmenu(item.key);
                        }
                      }}
                    >
                      <span className="nav-icon">{item.icon}</span>
                      <span className="nav-label">{item.label}</span>
                      <span className="nav-chevron" aria-hidden="true">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </span>
                    </button>

                    <div className={`admin-layout__submenu-wrap ${isOpen ? 'is-open' : ''}`}>
                      <div className="admin-layout__submenu">
                        {item.children.map((child) => {
                          const childActive = isChildActive(item, child);
                          return (
                            <button
                              key={child.key}
                              type="button"
                              className={`admin-layout__subitem ${childActive ? 'active' : ''}`}
                              onClick={() => handleNavigate(child.path)}
                            >
                              <span className="subitem-dot" />
                              <span className="subitem-label">{child.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {isCollapsed && (
                      <div className="admin-layout__flyout" role="menu">
                        <div className="admin-layout__flyout-title">{item.label}</div>
                        <div className="admin-layout__flyout-list">
                          {item.children.map((child) => {
                            const childActive = isChildActive(item, child);
                            return (
                              <button
                                key={child.key}
                                type="button"
                                className={`admin-layout__subitem ${childActive ? 'active' : ''}`}
                                onClick={() => handleNavigate(child.path)}
                              >
                                <span className="subitem-dot" />
                                <span className="subitem-label">{child.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

      </aside>

      {/* 2. MAIN WRAPPER */}
      <div className="admin-layout__wrapper">
        <header className="admin-layout__topbar">
          <div className="admin-layout__topbar-left">
            <button
              type="button"
              className="admin-layout__mobile-toggle"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Mở menu điều hướng"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="admin-layout__welcome">
              <strong>Chào mừng trở lại</strong>
              <span>Quản lý nhà hàng Hoa Sen</span>
            </div>
          </div>

          <div className="admin-layout__topbar-right">
            <NotificationBell />

            <div className="admin-layout__account" ref={accountMenuRef}>
              <button
                type="button"
                className="user-profile"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
              >
                <div className="avatar">{avatarInitials}</div>
                <div className="user-info">
                  <span className="name">{displayName}</span>
                  <span className="role">{displayRole}</span>
                </div>
                <svg className={`user-chevron ${accountMenuOpen ? 'open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {accountMenuOpen && (
                <div className="admin-layout__account-dropdown" role="menu">
                  <div className="account-dropdown-head">
                    <strong>{displayName}</strong>
                    <span>Vai trò: {displayRole}</span>
                  </div>
                  <button
                    type="button"
                    className="account-dropdown-item"
                    onClick={() => handleNavigate('/admin/notifications')}
                  >
                    Trung tâm thông báo
                  </button>
                  <button
                    type="button"
                    className="account-dropdown-item"
                    onClick={() => handleNavigate('/admin/settings')}
                  >
                    Cài đặt hệ thống
                  </button>
                  <div className="account-dropdown-divider" />
                  <button
                    type="button"
                    className="account-dropdown-item danger"
                    onClick={() => logout()}
                  >
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="admin-layout__main">
          <div className="admin-layout__header">
            <div className="admin-layout__title">
              <nav className="admin-layout__breadcrumb" aria-label="Breadcrumb">
                <span>Lotus Admin</span>
                {activeGroup && (
                  <>
                    <span className="bc-sep">/</span>
                    <span>{activeGroup.groupLabel}</span>
                  </>
                )}
                {activeItem && activeItem.label !== title && (
                  <>
                    <span className="bc-sep">/</span>
                    <span>{activeItem.label}</span>
                  </>
                )}
                <span className="bc-sep">/</span>
                <span className="bc-current">{title}</span>
              </nav>
              <h1>{title}</h1>
              {subtitle && <p className="subtitle">{subtitle}</p>}
            </div>
            {actions && <div className="admin-layout__actions">{actions}</div>}
          </div>

          <div className="admin-layout__content">{children}</div>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
