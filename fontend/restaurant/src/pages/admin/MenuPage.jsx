import { useState, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import AdminLayout from '../../components/admin/AdminLayout'
import AdminFilterCard from '../../components/admin/AdminFilterCard'
import '../../styles/pages/admin/MenuManagement.css'
import {
  getAllMenuItems,
  createMenuItem,
  updateMenuItem,
  updateMenuItemStatus,
  deleteMenuItem,
  generateMenuItemDescription,
} from '../../services/menuItemService'
import {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../../services/categoryService'
import {
  getAllCombos,
  createCombo,
  updateCombo,
  deleteCombo,
} from '../../services/comboService'
import { getImageFullUrl } from '../../services/apiClient'

function MenuPage() {
  const [searchParams] = useSearchParams()
  const validTabs = ['items', 'categories', 'combos']
  const tabParam = searchParams.get('tab')
  const initialTab = validTabs.includes(tabParam) ? tabParam : 'items'

  // viewMode: 'list' (danh sách) | 'item-form' (form món) | 'category-form' (form danh mục) | 'combo-form' (form combo)
  const [viewMode, setViewMode] = useState('list')
  const [activeTab, setActiveTab] = useState(initialTab) // 'items' | 'categories' | 'combos'

  useEffect(() => {
    const nextTab = searchParams.get('tab')
    if (nextTab && validTabs.includes(nextTab)) {
      setActiveTab(nextTab)
      setViewMode('list')
    }
  }, [searchParams])

  // Dữ liệu
  const [menuItems, setMenuItems] = useState([])
  const [categories, setCategories] = useState([])
  const [combos, setCombos] = useState([])
  const [loading, setLoading] = useState(false)
  const [isGeneratingDesc, setIsGeneratingDesc] = useState(false)

  // Bộ lọc Món ăn
  const [filterCategory, setFilterCategory] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [searchKeyword, setSearchKeyword] = useState('')

  // Bộ lọc Combo
  const [filterComboStatus, setFilterComboStatus] = useState('')
  const [searchComboKeyword, setSearchComboKeyword] = useState('')

  // Bộ lọc Danh mục
  const [filterCategoryStatus, setFilterCategoryStatus] = useState('')
  const [searchCategoryKeyword, setSearchCategoryKeyword] = useState('')

  // Toast thông báo
  const [toast, setToast] = useState(null)

  // State Form Món ăn
  const [editingItem, setEditingItem] = useState(null)
  const [itemFormData, setItemFormData] = useState({
    name: '',
    categoryId: '',
    price: '',
    mainIngredients: '',
    description: '',
    status: 'ACTIVE',
  })
  const [selectedFile, setSelectedFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [formSubmitting, setFormSubmitting] = useState(false)
  const fileInputRef = useRef(null)

  // State Form Danh mục
  const [editingCategory, setEditingCategory] = useState(null)
  const [categoryFormData, setCategoryFormData] = useState({
    name: '',
    description: '',
    status: 'ACTIVE',
  })

  // State Form Combo & Combo Items
  const [editingCombo, setEditingCombo] = useState(null)
  const [comboFormData, setComboFormData] = useState({
    name: '',
    price: '',
    description: '',
    status: 'ACTIVE',
  })
  const [comboSelectedFile, setComboSelectedFile] = useState(null)
  const [comboImagePreview, setComboImagePreview] = useState(null)
  const [selectedComboItems, setSelectedComboItems] = useState([]) // [{ menuItemId, quantity, menuItemName, menuItemPrice, menuItemImage }]
  const [addMenuItemId, setAddMenuItemId] = useState('')
  const [addMenuItemQty, setAddMenuItemQty] = useState(1)
  const comboFileInputRef = useRef(null)

  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3500)
  }

  // Tải dữ liệu từ API (Tải toàn bộ gồm cả ACTIVE và INACTIVE)
  const loadData = async () => {
    try {
      setLoading(true)
      const [catsResult, itemsResult, comboResult] = await Promise.allSettled([
        getAllCategories(),
        getAllMenuItems({
          categoryId: filterCategory || undefined,
          status: filterStatus || undefined,
          search: searchKeyword || undefined,
        }),
        getAllCombos(),
      ])

      if (catsResult.status === 'fulfilled') {
        setCategories(Array.isArray(catsResult.value) ? catsResult.value : [])
      }
      if (itemsResult.status === 'fulfilled') {
        setMenuItems(Array.isArray(itemsResult.value) ? itemsResult.value : [])
      }
      if (comboResult.status === 'fulfilled') {
        setCombos(Array.isArray(comboResult.value) ? comboResult.value : [])
      }

      if (catsResult.status === 'rejected' && itemsResult.status === 'rejected') {
        const err = catsResult.reason || itemsResult.reason
        showToast(err?.message || 'Lỗi khi tải dữ liệu từ máy chủ', 'error')
      }
    } catch (err) {
      showToast(err.message || 'Lỗi khi tải dữ liệu từ máy chủ', 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (viewMode === 'list') {
      loadData()
    }
  }, [viewMode, filterCategory, filterStatus, searchKeyword])

  const handleGenerateDescription = async () => {
    if (!itemFormData.name || !itemFormData.name.trim()) {
      showToast('Vui lòng nhập tên món ăn trước khi dùng AI viết mô tả', 'error')
      return
    }
    setIsGeneratingDesc(true)
    try {
      const selectedCat = categories.find((c) => String(c.id) === String(itemFormData.categoryId))
      const res = await generateMenuItemDescription({
        name: itemFormData.name.trim(),
        mainIngredients: itemFormData.mainIngredients?.trim() || '',
        categoryName: selectedCat?.name || '',
      })
      if (res.description) {
        setItemFormData((prev) => ({ ...prev, description: res.description }))
        showToast(res.usedGemini ? 'AI Gemini đã viết xong mô tả món ăn ✨' : 'Đã tạo mô tả gợi ý cho món ăn ✨', 'success')
      }
    } catch (err) {
      showToast(err.message || 'Lỗi khi tạo mô tả bằng AI', 'error')
    } finally {
      setIsGeneratingDesc(false)
    }
  }

  // --- XỬ LÝ FORM MÓN ĂN ---

  const handleOpenCreateItem = () => {
    setEditingItem(null)
    setItemFormData({
      name: '',
      categoryId: categories.length > 0 ? categories[0].id : '',
      price: '',
      mainIngredients: '',
      description: '',
      status: 'ACTIVE',
    })
    setSelectedFile(null)
    setImagePreview(null)
    setViewMode('item-form')
  }

  const handleOpenEditItem = (item) => {
    setEditingItem(item)
    setItemFormData({
      name: item.name || '',
      categoryId: item.categoryId || '',
      price: item.price || '',
      mainIngredients: item.mainIngredients || '',
      description: item.description || '',
      status: item.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    })
    setSelectedFile(null)
    setImagePreview(item.image ? getImageFullUrl(item.image) : null)
    setViewMode('item-form')
  }

  const handleFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg']
      if (!validTypes.includes(file.type)) {
        showToast('Vui lòng chọn định dạng ảnh hợp lệ (.jpg, .png, .webp, .gif)', 'error')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast('Dung lượng file ảnh không được vượt quá 10MB', 'error')
        return
      }
      setSelectedFile(file)
      setImagePreview(URL.createObjectURL(file))
    }
  }

  const handleRemoveImage = () => {
    setSelectedFile(null)
    setImagePreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleSaveItem = async (e) => {
    e.preventDefault()

    if (!itemFormData.name.trim()) {
      showToast('Vui lòng nhập tên món ăn', 'error')
      return
    }
    if (!itemFormData.categoryId) {
      showToast('Vui lòng chọn danh mục cho món ăn', 'error')
      return
    }
    if (!itemFormData.price || Number(itemFormData.price) <= 0) {
      showToast('Giá bán phải lớn hơn 0', 'error')
      return
    }

    try {
      setFormSubmitting(true)
      const formData = new FormData()
      formData.append('name', itemFormData.name.trim())
      formData.append('categoryId', itemFormData.categoryId)
      formData.append('price', itemFormData.price)
      formData.append('mainIngredients', itemFormData.mainIngredients || '')
      formData.append('description', itemFormData.description || '')
      formData.append('status', itemFormData.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE')

      if (selectedFile) {
        formData.append('image', selectedFile)
      }

      if (editingItem) {
        await updateMenuItem(editingItem.id, formData)
        showToast(`Cập nhật món "${itemFormData.name}" thành công!`)
      } else {
        await createMenuItem(formData)
        showToast(`Thêm món "${itemFormData.name}" thành công!`)
      }

      setViewMode('list')
      loadData()
    } catch (err) {
      showToast(err.message || 'Lỗi khi lưu món ăn', 'error')
    } finally {
      setFormSubmitting(false)
    }
  }

  const handleQuickStatusChange = async (itemId, newStatus) => {
    try {
      await updateMenuItemStatus(itemId, newStatus)
      showToast('Đã cập nhật trạng thái món ăn!')
      setMenuItems((prev) =>
        prev.map((item) => (item.id === itemId ? { ...item, status: newStatus } : item))
      )
    } catch (err) {
      showToast(err.message || 'Không thể đổi trạng thái', 'error')
    }
  }

  // --- XỬ LÝ FORM DANH MỤC ---

  const handleOpenCreateCategory = () => {
    setEditingCategory(null)
    setCategoryFormData({
      name: '',
      description: '',
      status: 'ACTIVE',
    })
    setViewMode('category-form')
  }

  const handleOpenEditCategory = (cat) => {
    setEditingCategory(cat)
    setCategoryFormData({
      name: cat.name || '',
      description: cat.description || '',
      status: cat.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    })
    setViewMode('category-form')
  }

  const handleSaveCategory = async (e) => {
    e.preventDefault()

    if (!categoryFormData.name.trim()) {
      showToast('Vui lòng nhập tên danh mục', 'error')
      return
    }

    try {
      setFormSubmitting(true)
      if (editingCategory) {
        await updateCategory(editingCategory.id, categoryFormData)
        showToast(`Cập nhật danh mục "${categoryFormData.name}" thành công!`)
      } else {
        await createCategory(categoryFormData)
        showToast(`Tạo danh mục "${categoryFormData.name}" thành công!`)
      }

      setViewMode('list')
      setActiveTab('categories')
      loadData()
    } catch (err) {
      showToast(err.message || 'Lỗi khi lưu danh mục', 'error')
    } finally {
      setFormSubmitting(false)
    }
  }

  const handleQuickCategoryStatusChange = async (cat, newStatus) => {
    try {
      await updateCategory(cat.id, {
        name: cat.name,
        description: cat.description,
        status: newStatus,
      })
      showToast('Đã cập nhật trạng thái danh mục!')
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, status: newStatus } : c))
      )
    } catch (err) {
      showToast(err.message || 'Không thể đổi trạng thái danh mục', 'error')
    }
  }

  // --- XỬ LÝ FORM COMBO & MÓN ĂN TRONG COMBO ---

  const handleOpenCreateCombo = () => {
    setEditingCombo(null)
    setComboFormData({
      name: '',
      price: '',
      description: '',
      status: 'ACTIVE',
    })
    setComboSelectedFile(null)
    setComboImagePreview(null)
    setSelectedComboItems([])
    setAddMenuItemId('')
    setAddMenuItemQty(1)
    setViewMode('combo-form')
  }

  const handleOpenEditCombo = (combo) => {
    setEditingCombo(combo)
    setComboFormData({
      name: combo.name || '',
      price: combo.price || '',
      description: combo.description || '',
      status: combo.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    })
    setComboSelectedFile(null)
    setComboImagePreview(combo.image ? getImageFullUrl(combo.image) : null)

    // Map combo items
    const existingItems = (combo.items || []).map((i) => ({
      menuItemId: i.menuItemId,
      quantity: i.quantity || 1,
      menuItemName: i.menuItemName,
      menuItemPrice: i.menuItemPrice,
      menuItemImage: i.menuItemImage,
    }))
    setSelectedComboItems(existingItems)
    setAddMenuItemId('')
    setAddMenuItemQty(1)
    setViewMode('combo-form')
  }

  const handleAddDishToCombo = () => {
    if (!addMenuItemId) {
      showToast('Vui lòng chọn món ăn cần thêm vào combo', 'error')
      return
    }

    const dish = menuItems.find((m) => String(m.id) === String(addMenuItemId))
    if (!dish) return

    setSelectedComboItems((prev) => {
      const idx = prev.findIndex((i) => String(i.menuItemId) === String(dish.id))
      if (idx >= 0) {
        const updated = [...prev]
        updated[idx].quantity += Number(addMenuItemQty)
        return updated
      } else {
        return [
          ...prev,
          {
            menuItemId: dish.id,
            quantity: Number(addMenuItemQty),
            menuItemName: dish.name,
            menuItemPrice: dish.price,
            menuItemImage: dish.image,
          },
        ]
      }
    })

    setAddMenuItemId('')
    setAddMenuItemQty(1)
    showToast(`Đã thêm món "${dish.name}" vào danh sách combo`)
  }

  const handleUpdateComboItemQty = (index, delta) => {
    setSelectedComboItems((prev) => {
      const updated = [...prev]
      const newQty = updated[index].quantity + delta
      if (newQty <= 0) {
        updated.splice(index, 1)
      } else {
        updated[index].quantity = newQty
      }
      return updated
    })
  }

  const handleRemoveDishFromCombo = (index) => {
    setSelectedComboItems((prev) => prev.filter((_, i) => i !== index))
  }

  const handleComboFileChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg']
      if (!validTypes.includes(file.type)) {
        showToast('Vui lòng chọn định dạng ảnh hợp lệ (.jpg, .png, .webp, .gif)', 'error')
        return
      }
      if (file.size > 10 * 1024 * 1024) {
        showToast('Dung lượng file ảnh không được vượt quá 10MB', 'error')
        return
      }
      setComboSelectedFile(file)
      setComboImagePreview(URL.createObjectURL(file))
    }
  }

  const handleRemoveComboImage = () => {
    setComboSelectedFile(null)
    setComboImagePreview(null)
    if (comboFileInputRef.current) {
      comboFileInputRef.current.value = ''
    }
  }

  const handleSaveCombo = async (e) => {
    e.preventDefault()

    if (!comboFormData.name.trim()) {
      showToast('Vui lòng nhập tên combo', 'error')
      return
    }
    if (!comboFormData.price || Number(comboFormData.price) <= 0) {
      showToast('Giá bán combo phải lớn hơn 0', 'error')
      return
    }

    try {
      setFormSubmitting(true)
      const formData = new FormData()
      formData.append('name', comboFormData.name.trim())
      formData.append('price', comboFormData.price)
      formData.append('description', comboFormData.description || '')
      formData.append('status', comboFormData.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE')

      if (comboSelectedFile) {
        formData.append('image', comboSelectedFile)
      }

      // Đưa danh sách combo items vào form
      const itemsPayload = selectedComboItems.map((item) => ({
        menuItemId: item.menuItemId,
        quantity: item.quantity,
      }))
      formData.append('itemsJson', JSON.stringify(itemsPayload))

      if (editingCombo) {
        await updateCombo(editingCombo.id, formData)
        showToast(`Cập nhật combo "${comboFormData.name}" thành công!`)
      } else {
        await createCombo(formData)
        showToast(`Thêm combo "${comboFormData.name}" thành công!`)
      }

      setViewMode('list')
      setActiveTab('combos')
      loadData()
    } catch (err) {
      showToast(err.message || 'Lỗi khi lưu combo', 'error')
    } finally {
      setFormSubmitting(false)
    }
  }

  const handleQuickComboStatusChange = async (combo, newStatus) => {
    try {
      const formData = new FormData()
      formData.append('name', combo.name)
      formData.append('price', combo.price)
      formData.append('description', combo.description || '')
      formData.append('status', newStatus)

      await updateCombo(combo.id, formData)
      showToast('Đã cập nhật trạng thái combo!')
      setCombos((prev) =>
        prev.map((c) => (c.id === combo.id ? { ...c, status: newStatus } : c))
      )
    } catch (err) {
      showToast(err.message || 'Không thể đổi trạng thái combo', 'error')
    }
  }

  // --- QUẢN LÝ XÓA MỀM (ẨN) & KHÔI PHỤC (HIỂN THỊ) ---
  const [deleteConfirm, setDeleteConfirm] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const openDeleteConfirm = (type, target) => {
    setDeleteConfirm({ type, target })
  }

  const closeDeleteConfirm = () => {
    if (deleting) return
    setDeleteConfirm(null)
  }

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return
    const { type, target } = deleteConfirm
    setDeleting(true)
    try {
      if (type === 'item') {
        await updateMenuItemStatus(target.id, 'INACTIVE')
        showToast(`Đã chuyển món "${target.name}" sang trạng thái Ẩn`)
        setMenuItems((prev) =>
          prev.map((i) => (i.id === target.id ? { ...i, status: 'INACTIVE' } : i))
        )
      } else if (type === 'category') {
        await updateCategory(target.id, {
          name: target.name,
          description: target.description,
          status: 'INACTIVE',
        })
        showToast(`Đã chuyển danh mục "${target.name}" sang trạng thái Ẩn`)
        setCategories((prev) =>
          prev.map((c) => (c.id === target.id ? { ...c, status: 'INACTIVE' } : c))
        )
      } else if (type === 'combo') {
        const formData = new FormData()
        formData.append('name', target.name)
        formData.append('price', target.price)
        formData.append('description', target.description || '')
        formData.append('status', 'INACTIVE')
        await updateCombo(target.id, formData)
        showToast(`Đã chuyển combo "${target.name}" sang trạng thái Ẩn`)
        setCombos((prev) =>
          prev.map((c) => (c.id === target.id ? { ...c, status: 'INACTIVE' } : c))
        )
      }
      setDeleteConfirm(null)
    } catch (err) {
      showToast(err.message || 'Thao tác thất bại', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const handleRestoreItem = async (item) => {
    try {
      await updateMenuItemStatus(item.id, 'ACTIVE')
      showToast(`Đã khôi phục hiển thị món "${item.name}"!`)
      setMenuItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, status: 'ACTIVE' } : i))
      )
    } catch (err) {
      showToast(err.message || 'Không thể khôi phục trạng thái', 'error')
    }
  }

  const handleRestoreCategory = async (cat) => {
    try {
      await updateCategory(cat.id, {
        name: cat.name,
        description: cat.description,
        status: 'ACTIVE',
      })
      showToast(`Đã khôi phục hiển thị danh mục "${cat.name}"!`)
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, status: 'ACTIVE' } : c))
      )
    } catch (err) {
      showToast(err.message || 'Không thể khôi phục danh mục', 'error')
    }
  }

  const handleRestoreCombo = async (combo) => {
    try {
      const formData = new FormData()
      formData.append('name', combo.name)
      formData.append('price', combo.price)
      formData.append('description', combo.description || '')
      formData.append('status', 'ACTIVE')
      await updateCombo(combo.id, formData)
      showToast(`Đã khôi phục hiển thị combo "${combo.name}"!`)
      setCombos((prev) =>
        prev.map((c) => (c.id === combo.id ? { ...c, status: 'ACTIVE' } : c))
      )
    } catch (err) {
      showToast(err.message || 'Không thể khôi phục combo', 'error')
    }
  }

  const formatCurrency = (val) => {
    if (!val) return '0 ₫'
    return Number(val).toLocaleString('vi-VN') + ' ₫'
  }

  // Tính tổng giá tiền gốc các món trong combo
  const totalOriginalDishPrice = selectedComboItems.reduce(
    (sum, item) => sum + (item.menuItemPrice || 0) * item.quantity,
    0
  )
  const savingsAmount = totalOriginalDishPrice - (Number(comboFormData.price) || 0)

  // Thống kê
  const totalItems = menuItems.length
  const activeCount = menuItems.filter((i) => i.status === 'ACTIVE' || !i.status).length
  const totalCategories = categories.length
  const activeCategoriesCount = categories.filter((c) => c.status === 'ACTIVE' || !c.status).length
  const totalCombos = combos.length
  const activeCombosCount = combos.filter((c) => c.status === 'ACTIVE' || !c.status).length

  // Lọc danh sách combo ở giao diện
  const filteredCombos = combos.filter((c) => {
    const matchStatus =
      !filterComboStatus ||
      (filterComboStatus === 'ACTIVE' ? c.status !== 'INACTIVE' : c.status === 'INACTIVE')
    const matchSearch =
      !searchComboKeyword ||
      c.name.toLowerCase().includes(searchComboKeyword.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchComboKeyword.toLowerCase()))
    return matchStatus && matchSearch
  })

  // Lọc danh mục ở giao diện
  const filteredCategories = categories.filter((c) => {
    const matchStatus =
      !filterCategoryStatus ||
      (filterCategoryStatus === 'ACTIVE' ? c.status !== 'INACTIVE' : c.status === 'INACTIVE')
    const matchSearch =
      !searchCategoryKeyword ||
      c.name.toLowerCase().includes(searchCategoryKeyword.toLowerCase()) ||
      (c.description && c.description.toLowerCase().includes(searchCategoryKeyword.toLowerCase()))
    return matchStatus && matchSearch
  })

  const selectedCategoryObj = categories.find((c) => String(c.id) === String(itemFormData.categoryId))

  return (
    <AdminLayout
      title={
        viewMode === 'item-form'
          ? editingItem
            ? 'Chỉnh sửa món ăn'
            : 'Thêm món ăn mới'
          : viewMode === 'category-form'
            ? editingCategory
              ? 'Chỉnh sửa danh mục'
              : 'Thêm danh mục mới'
            : viewMode === 'combo-form'
              ? editingCombo
                ? 'Chỉnh sửa Combo'
                : 'Thêm Combo mới'
              : activeTab === 'categories'
                ? 'Quản lý danh mục'
                : activeTab === 'combos'
                  ? 'Quản lý Combo'
                  : 'Quản lý món ăn'
      }
      subtitle="Thực đơn"
      actions={
        viewMode === 'list' ? (
          <button
            type="button"
            className="primary-btn"
            onClick={
              activeTab === 'categories'
                ? handleOpenCreateCategory
                : activeTab === 'combos'
                  ? handleOpenCreateCombo
                  : handleOpenCreateItem
            }
          >
            {activeTab === 'categories'
              ? '+ Thêm danh mục mới'
              : activeTab === 'combos'
                ? '+ Thêm combo mới'
                : '+ Thêm món ăn mới'}
          </button>
        ) : (
          <button type="button" className="btn-secondary" onClick={() => setViewMode('list')}>
            ← Quay lại danh sách
          </button>
        )
      }
    >
      <div className="menu-mgmt-container">
        {/* ========================================================
            VIEW 1: FORM THÊM / SỬA MÓN ĂN
            ======================================================== */}
        {viewMode === 'item-form' && (
          <div className="form-page-card">
            <div className="form-page-header">
              <div className="form-page-header-title">
                <h2>{editingItem ? 'Chỉnh sửa thông tin món ăn' : 'Tạo món ăn mới'}</h2>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setViewMode('list')}
                disabled={formSubmitting}
              >
                ← Quay lại danh sách
              </button>
            </div>

            <form onSubmit={handleSaveItem}>
              <div className="form-page-layout">
                {/* CỘT TRÁI: THÔNG TIN CHI TIẾT */}
                <div className="form-column-main">
                  <div className="form-section-box">
                    <h4 className="form-section-title">Thông tin cơ bản</h4>

                    <div className="form-group-large">
                      <label>Tên món ăn <span style={{ color: '#ef5350' }}>*</span></label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Bò lúc lắc sốt tiêu xanh"
                        value={itemFormData.name}
                        onChange={(e) => setItemFormData({ ...itemFormData, name: e.target.value })}
                        required
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <div className="form-group-large">
                        <label>Danh mục <span style={{ color: '#ef5350' }}>*</span></label>
                        <select
                          value={itemFormData.categoryId}
                          onChange={(e) =>
                            setItemFormData({ ...itemFormData, categoryId: e.target.value })
                          }
                          required
                        >
                          <option value="">-- Chọn danh mục --</option>
                          {categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group-large">
                        <label>Giá bán (VNĐ) <span style={{ color: '#ef5350' }}>*</span></label>
                        <input
                          type="number"
                          placeholder="Ví dụ: 150000"
                          min="1000"
                          step="1000"
                          value={itemFormData.price}
                          onChange={(e) =>
                            setItemFormData({ ...itemFormData, price: e.target.value })
                          }
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group-large">
                      <label>Trạng thái hiển thị</label>
                      <select
                        value={itemFormData.status}
                        onChange={(e) => setItemFormData({ ...itemFormData, status: e.target.value })}
                      >
                        <option value="ACTIVE">Hiển thị</option>
                        <option value="INACTIVE">Ẩn</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-section-box">
                    <h4 className="form-section-title">Nguyên liệu & Mô tả</h4>

                    <div className="form-group-large">
                      <label>Thành phần chính</label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Thịt bò Úc tươi, ớt chuông, hành tây, sốt bơ tỏi tiêu đen"
                        value={itemFormData.mainIngredients}
                        onChange={(e) =>
                          setItemFormData({ ...itemFormData, mainIngredients: e.target.value })
                        }
                      />
                    </div>

                    <div className="form-group-large">
                      <div className="desc-label-row">
                        <label>Mô tả món ăn</label>
                        <button
                          type="button"
                          className="ai-generate-btn"
                          onClick={handleGenerateDescription}
                          disabled={isGeneratingDesc || !itemFormData.name.trim()}
                          title="Nhập tên món và nguyên liệu chính rồi bấm để AI tự viết mô tả"
                        >
                          {isGeneratingDesc ? '⏳ Đang viết...' : '✨ AI viết mô tả'}
                        </button>
                      </div>
                      <textarea
                        rows="4"
                        placeholder="Mô tả hương vị đặc trưng, độ cay hoặc lưu ý khi phục vụ..."
                        value={itemFormData.description}
                        onChange={(e) =>
                          setItemFormData({ ...itemFormData, description: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* CỘT PHẢI: UPLOAD HÌNH ẢNH & XEM TRƯỚC */}
                <div className="form-column-side">
                  <div className="form-section-box">
                    <h4 className="form-section-title">Hình ảnh món ăn</h4>

                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/png, image/jpeg, image/webp, image/gif"
                      style={{ display: 'none' }}
                      onChange={handleFileChange}
                    />

                    {imagePreview ? (
                      <div className="image-preview-card-large">
                        <img src={imagePreview} alt="Xem trước ảnh món" />
                        <div className="preview-overlay-actions">
                          <button
                            type="button"
                            className="overlay-btn"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            Đổi ảnh khác
                          </button>
                          <button
                            type="button"
                            className="overlay-btn danger"
                            onClick={handleRemoveImage}
                          >
                            Xóa ảnh
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="image-upload-dropzone-large"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <span className="dropzone-text-prompt">Tải ảnh lên</span>
                        <span className="dropzone-text-large">Chọn 1 hình ảnh từ máy tính</span>
                        <span className="dropzone-subtext-large">
                          Hỗ trợ định dạng JPG, PNG, WEBP (Dung lượng tối đa 10MB)
                        </span>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ marginTop: 8 }}
                          onClick={(e) => {
                            e.stopPropagation()
                            fileInputRef.current?.click()
                          }}
                        >
                          Chọn tệp ảnh
                        </button>
                      </div>
                    )}
                  </div>

                  {/* LIVE PREVIEW */}
                  <div className="form-section-box">
                    <h4 className="form-section-title">Xem trước hiển thị trên Menu</h4>
                    <div className="live-preview-box">
                      {imagePreview ? (
                        <img src={imagePreview} alt="Preview" className="live-preview-img" />
                      ) : (
                        <div
                          className="live-preview-img"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '1.8rem',
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: 600 }}>Chưa có ảnh</span>
                        </div>
                      )}
                      <div className="live-preview-info">
                        <span className="live-preview-title">
                          {itemFormData.name || 'Tên món ăn'}
                        </span>
                        <span style={{ fontSize: '0.78rem', color: '#6a7e71' }}>
                          {selectedCategoryObj ? selectedCategoryObj.name : 'Danh mục'}
                        </span>
                        <span className="live-preview-price">
                          {itemFormData.price ? formatCurrency(itemFormData.price) : '0 ₫'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-page-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setViewMode('list')}
                  disabled={formSubmitting}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="btn-primary-large" disabled={formSubmitting}>
                  {formSubmitting ? (
                    '⏳ Đang lưu dữ liệu...'
                  ) : editingItem ? (
                    'Cập nhật món ăn'
                  ) : (
                    'Thêm món ăn'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================
            VIEW 2: FORM THÊM / SỬA DANH MỤC
            ======================================================== */}
        {viewMode === 'category-form' && (
          <div className="form-page-card" style={{ maxWidth: 700, margin: '0 auto' }}>
            <div className="form-page-header">
              <div className="form-page-header-title">
                <h2>{editingCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}</h2>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setViewMode('list')}
                disabled={formSubmitting}
              >
                ← Quay lại
              </button>
            </div>

            <form onSubmit={handleSaveCategory}>
              <div className="form-section-box">
                <div className="form-group-large">
                  <label>Tên danh mục <span style={{ color: '#ef5350' }}>*</span></label>
                  <input
                    type="text"
                    placeholder="Ví dụ: Món Khai Vị, Món Chính, Đồ Uống, Tráng Miệng..."
                    value={categoryFormData.name}
                    onChange={(e) =>
                      setCategoryFormData({ ...categoryFormData, name: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="form-group-large">
                  <label>Trạng thái danh mục</label>
                  <select
                    value={categoryFormData.status}
                    onChange={(e) =>
                      setCategoryFormData({ ...categoryFormData, status: e.target.value })
                    }
                  >
                    <option value="ACTIVE">Hoạt động (Hiển thị)</option>
                    <option value="INACTIVE">Tạm dừng (Ẩn)</option>
                  </select>
                </div>

                <div className="form-group-large">
                  <label>Mô tả danh mục</label>
                  <textarea
                    rows="4"
                    placeholder="Mô tả nhóm món ăn này phục vụ cho loại thực đơn nào..."
                    value={categoryFormData.description}
                    onChange={(e) =>
                      setCategoryFormData({ ...categoryFormData, description: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-page-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setViewMode('list')}
                  disabled={formSubmitting}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="btn-primary-large" disabled={formSubmitting}>
                  {formSubmitting ? (
                    '⏳ Đang lưu...'
                  ) : editingCategory ? (
                    'Cập nhật danh mục'
                  ) : (
                    'Thêm danh mục'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================
            VIEW 3: FORM THÊM / SỬA COMBO (VỚI QUẢN LÝ COMBO ITEMS)
            ======================================================== */}
        {viewMode === 'combo-form' && (
          <div className="form-page-card">
            <div className="form-page-header">
              <div className="form-page-header-title">
                <h2>{editingCombo ? 'Chỉnh sửa thông tin Combo' : 'Tạo Combo mới'}</h2>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setViewMode('list')}
                disabled={formSubmitting}
              >
                ← Quay lại danh sách
              </button>
            </div>

            <form onSubmit={handleSaveCombo}>
              <div className="form-page-layout">
                {/* CỘT TRÁI: THÔNG TIN CHI TIẾT & CHỌN MÓN VÀO COMBO */}
                <div className="form-column-main">
                  <div className="form-section-box">
                    <h4 className="form-section-title">Thông tin cơ bản</h4>

                    <div className="form-group-large">
                      <label>Tên Combo <span style={{ color: '#ef5350' }}>*</span></label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Combo Gia Đình Hạnh Phúc 4 Người"
                        value={comboFormData.name}
                        onChange={(e) => setComboFormData({ ...comboFormData, name: e.target.value })}
                        required
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                      <div className="form-group-large">
                        <label>Giá Combo (VNĐ) <span style={{ color: '#ef5350' }}>*</span></label>
                        <input
                          type="number"
                          placeholder="Ví dụ: 499000"
                          min="1000"
                          step="1000"
                          value={comboFormData.price}
                          onChange={(e) =>
                            setComboFormData({ ...comboFormData, price: e.target.value })
                          }
                          required
                        />
                      </div>

                      <div className="form-group-large">
                        <label>Trạng thái hiển thị</label>
                        <select
                          value={comboFormData.status}
                          onChange={(e) => setComboFormData({ ...comboFormData, status: e.target.value })}
                        >
                          <option value="ACTIVE">Hiển thị</option>
                          <option value="INACTIVE">Ẩn</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* QUẢN LÝ CÁC MÓN ĂN TRONG COMBO (COMBO ITEMS) */}
                  <div className="form-section-box">
                    <h4 className="form-section-title">Danh sách món ăn trong Combo</h4>

                    <div className="combo-items-builder">
                      <div className="combo-item-add-row">
                        <select
                          value={addMenuItemId}
                          onChange={(e) => setAddMenuItemId(e.target.value)}
                        >
                          <option value="">-- Chọn món ăn để thêm vào Combo --</option>
                          {menuItems.map((item) => (
                            <option key={item.id} value={item.id}>
                              {item.name} ({formatCurrency(item.price)})
                            </option>
                          ))}
                        </select>

                        <div className="qty-input-box">
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => setAddMenuItemQty((q) => Math.max(1, q - 1))}
                          >
                            -
                          </button>
                          <span className="qty-val">{addMenuItemQty}</span>
                          <button
                            type="button"
                            className="qty-btn"
                            onClick={() => setAddMenuItemQty((q) => q + 1)}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          className="combo-add-item-btn"
                          onClick={handleAddDishToCombo}
                        >
                          + Thêm vào Combo
                        </button>
                      </div>

                      {/* BẢNG CÁC MÓN ĐÃ CHỌN TRONG COMBO */}
                      {selectedComboItems.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '16px', color: '#8b9c91', fontSize: '0.88rem' }}>
                          Chưa có món ăn nào được chọn. Hãy chọn món ở trên để đưa vào Combo!
                        </div>
                      ) : (
                        <>
                          <table className="combo-selected-items-table">
                            <thead>
                              <tr>
                                <th>Tên món ăn</th>
                                <th>Đơn giá gốc</th>
                                <th style={{ textAlign: 'center' }}>Số lượng</th>
                                <th>Thành tiền</th>
                                <th style={{ textAlign: 'right' }}>Thao tác</th>
                              </tr>
                            </thead>
                            <tbody>
                              {selectedComboItems.map((item, idx) => (
                                <tr key={idx}>
                                  <td>
                                    <strong style={{ color: '#1e3527' }}>{item.menuItemName}</strong>
                                  </td>
                                  <td style={{ color: '#6a7e71' }}>{formatCurrency(item.menuItemPrice)}</td>
                                  <td style={{ textAlign: 'center' }}>
                                    <div className="qty-input-box" style={{ display: 'inline-flex' }}>
                                      <button
                                        type="button"
                                        className="qty-btn"
                                        style={{ width: 28, height: 28 }}
                                        onClick={() => handleUpdateComboItemQty(idx, -1)}
                                      >
                                        -
                                      </button>
                                      <span className="qty-val" style={{ width: 30, fontSize: '0.85rem' }}>
                                        {item.quantity}
                                      </span>
                                      <button
                                        type="button"
                                        className="qty-btn"
                                        style={{ width: 28, height: 28 }}
                                        onClick={() => handleUpdateComboItemQty(idx, 1)}
                                      >
                                        +
                                      </button>
                                    </div>
                                  </td>
                                  <td style={{ fontWeight: 700, color: '#1e3527' }}>
                                    {formatCurrency((item.menuItemPrice || 0) * item.quantity)}
                                  </td>
                                  <td style={{ textAlign: 'right' }}>
                                    <button
                                      type="button"
                                      className="action-btn danger"
                                      style={{ padding: '4px 8px', fontSize: '0.78rem' }}
                                      onClick={() => handleRemoveDishFromCombo(idx)}
                                    >
                                      Bỏ món
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          {/* SO SÁNH GIÁ & SỐ TIỀN TIẾT KIỆM */}
                          <div className="combo-price-compare-box">
                            <div>
                              <span>Tổng giá gốc các món: </span>
                              <strong style={{ textDecoration: 'line-through', color: '#8d6e63' }}>
                                {formatCurrency(totalOriginalDishPrice)}
                              </strong>
                            </div>
                            <div>
                              {savingsAmount > 0 ? (
                                <span style={{ color: '#2e7d32', fontWeight: 700 }}>
                                  Tiết kiệm cho khách hàng: {formatCurrency(savingsAmount)}
                                </span>
                              ) : (
                                <span style={{ color: '#ef6c00' }}>
                                  Giá bán Combo: {formatCurrency(comboFormData.price)}
                                </span>
                              )}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="form-section-box">
                    <h4 className="form-section-title">Ghi chú & Mô tả</h4>

                    <div className="form-group-large">
                      <label>Mô tả bổ sung (Khẩu phần, lưu ý phục vụ, ưu đãi đi kèm...)</label>
                      <textarea
                        rows="3"
                        placeholder="Mô tả thêm lưu ý phục vụ hoặc quà tặng đính kèm nếu có..."
                        value={comboFormData.description}
                        onChange={(e) =>
                          setComboFormData({ ...comboFormData, description: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </div>

                {/* CỘT PHẢI: UPLOAD HÌNH ẢNH & XEM TRƯỚC COMBO */}
                <div className="form-column-side">
                  <div className="form-section-box">
                    <h4 className="form-section-title">Hình ảnh Combo</h4>

                    <input
                      type="file"
                      ref={comboFileInputRef}
                      accept="image/png, image/jpeg, image/webp, image/gif"
                      style={{ display: 'none' }}
                      onChange={handleComboFileChange}
                    />

                    {comboImagePreview ? (
                      <div className="image-preview-card-large">
                        <img src={comboImagePreview} alt="Xem trước ảnh combo" />
                        <div className="preview-overlay-actions">
                          <button
                            type="button"
                            className="overlay-btn"
                            onClick={() => comboFileInputRef.current?.click()}
                          >
                            Đổi ảnh khác
                          </button>
                          <button
                            type="button"
                            className="overlay-btn danger"
                            onClick={handleRemoveComboImage}
                          >
                            Xóa ảnh
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="image-upload-dropzone-large"
                        onClick={() => comboFileInputRef.current?.click()}
                      >
                        <span className="dropzone-text-prompt">Tải ảnh lên</span>
                        <span className="dropzone-text-large">Chọn hình ảnh cho Combo</span>
                        <span className="dropzone-subtext-large">
                          Hỗ trợ định dạng JPG, PNG, WEBP (Dung lượng tối đa 10MB)
                        </span>
                        <button
                          type="button"
                          className="btn-secondary"
                          style={{ marginTop: 8 }}
                          onClick={(e) => {
                            e.stopPropagation()
                            comboFileInputRef.current?.click()
                          }}
                        >
                          Chọn tệp ảnh
                        </button>
                      </div>
                    )}
                  </div>

                  {/* LIVE PREVIEW COMBO */}
                  <div className="form-section-box">
                    <h4 className="form-section-title">Xem trước hiển thị Combo</h4>
                    <div className="live-preview-box" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                        {comboImagePreview ? (
                          <img src={comboImagePreview} alt="Preview Combo" className="live-preview-img" />
                        ) : (
                          <div
                            className="live-preview-img"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '1.8rem',
                            }}
                          >
                            <span style={{ fontSize: '0.8rem', color: '#9ca3af', fontWeight: 600 }}>Chưa có ảnh</span>
                          </div>
                        )}
                        <div className="live-preview-info">
                          <span className="live-preview-title">
                            {comboFormData.name || 'Tên Combo'}
                          </span>
                          <span style={{ fontSize: '0.78rem', color: '#ef6c00', fontWeight: 600 }}>
                            COMBO TIẾT KIỆM ({selectedComboItems.length} món)
                          </span>
                          <span className="live-preview-price">
                            {comboFormData.price ? formatCurrency(comboFormData.price) : '0 ₫'}
                          </span>
                        </div>
                      </div>

                      {/* HIỂN THỊ CÁC MÓN ĂN ĐÃ CHỌN TRONG PREVIEW */}
                      {selectedComboItems.length > 0 && (
                        <div className="combo-dishes-tags" style={{ marginTop: 10, borderTop: '1px solid #edf2ee', paddingTop: 10 }}>
                          {selectedComboItems.map((item, i) => (
                            <span key={i} className="dish-pill-badge">
                              <span className="qty">{item.quantity}x</span> {item.menuItemName}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-page-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setViewMode('list')}
                  disabled={formSubmitting}
                >
                  Hủy bỏ
                </button>
                <button type="submit" className="btn-primary-large" disabled={formSubmitting}>
                  {formSubmitting ? (
                    '⏳ Đang lưu dữ liệu...'
                  ) : editingCombo ? (
                    'Cập nhật Combo'
                  ) : (
                    'Thêm Combo'
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================
            VIEW 4: DANH SÁCH MÓN ĂN, DANH MỤC & COMBO (LIST VIEW)
            ======================================================== */}
        {viewMode === 'list' && (
          <>
            {/* TAB 1: MÓN ĂN */}
            {activeTab === 'items' && (
              <>
                {/* ── UNIFIED FILTER CARD (MÓN ĂN) ── */}
                <AdminFilterCard
                  searchPlaceholder="Tìm theo tên món ăn, nguyên liệu, mô tả..."
                  searchValue={searchKeyword}
                  onSearchChange={setSearchKeyword}
                  onReset={() => {
                    setFilterCategory('')
                    setFilterStatus('')
                    setSearchKeyword('')
                  }}
                  hasActiveFilters={Boolean(filterCategory || filterStatus || searchKeyword)}
                  totalResults={menuItems.length}
                  filters={[
                    {
                      id: 'category',
                      label: 'Danh mục',
                      value: filterCategory,
                      onChange: setFilterCategory,
                      defaultValue: '',
                      options: [
                        { value: '', label: 'Tất cả danh mục' },
                        ...categories.map((cat) => ({
                          value: String(cat.id),
                          label: cat.name,
                        })),
                      ],
                    },
                    {
                      id: 'status',
                      label: 'Trạng thái món',
                      value: filterStatus,
                      onChange: setFilterStatus,
                      defaultValue: '',
                      options: [
                        { value: '', label: 'Tất cả món', count: totalItems },
                        { value: 'ACTIVE', label: 'Đang phục vụ', count: activeCount },
                        { value: 'INACTIVE', label: 'Tạm ngưng', count: totalItems - activeCount },
                      ],
                    },
                  ]}
                />

                <div className="table-card">
                  {loading ? (
                    <div className="table-loading-state">
                      <div className="spinner" />
                      <p>Đang tải danh sách món ăn...</p>
                    </div>
                  ) : menuItems.length === 0 ? (
                    <div className="table-empty-state">
                      
                      <p>Chưa có món ăn nào trong thực đơn.</p>
                      <button
                        className="btn-primary-large"
                        onClick={handleOpenCreateItem}
                        style={{ marginTop: 14 }}
                      >
                        + Thêm món ăn đầu tiên
                      </button>
                    </div>
                  ) : (
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '38%' }}>Món ăn & Nguyên liệu</th>
                          <th>Danh mục</th>
                          <th>Giá bán</th>
                          <th>Trạng thái</th>
                          <th style={{ textAlign: 'right' }}>Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {menuItems.map((item) => (
                          <tr
                            key={item.id}
                            className="clickable-row"
                            onClick={() => handleOpenEditItem(item)}
                            style={{ cursor: 'pointer' }}
                            title="Bấm để xem chi tiết và chỉnh sửa món ăn"
                          >
                            <td>
                              <div className="menu-item-row-cell">
                                <div className="item-thumb-wrapper">
                                  {item.image ? (
                                    <img
                                      src={getImageFullUrl(item.image)}
                                      alt={item.name}
                                      className="item-thumb-img"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none'
                                        if (e.currentTarget.nextElementSibling) {
                                          e.currentTarget.nextElementSibling.style.display = 'flex'
                                        }
                                      }}
                                    />
                                  ) : null}
                                  <span
                                    className="item-thumb-empty"
                                    style={{ display: item.image ? 'none' : 'flex' }}
                                  >
                                    Chưa có ảnh
                                  </span>
                                </div>
                                <div className="item-meta">
                                  <span className="item-name">{item.name}</span>
                                  {item.mainIngredients && (
                                    <span
                                      className="item-ingredients"
                                      title={item.mainIngredients}
                                    >
                                      {item.mainIngredients}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="category-tag">
                                {item.categoryName || 'Chưa phân loại'}
                              </span>
                            </td>
                            <td className="price">{formatCurrency(item.price)}</td>
                            <td>
                              <span
                                className={`status-pill-badge ${item.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'}`}
                              >
                                {item.status === 'INACTIVE' ? 'Ẩn' : 'Hiển thị'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="actions-cell-wrapper">
                                <button
                                  className="action-btn"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleOpenEditItem(item)
                                  }}
                                  title="Sửa món ăn"
                                >
                                  Sửa
                                </button>
                                {item.status === 'INACTIVE' ? (
                                  <button
                                    className="action-btn restore"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleRestoreItem(item)
                                    }}
                                    title="Hiển thị lại món ăn"
                                  >
                                    Hiển thị lại
                                  </button>
                                ) : (
                                  <button
                                    className="action-btn delete"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openDeleteConfirm('item', item)
                                    }}
                                    title="Ẩn món ăn"
                                  >
                                    Xóa
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}

            {/* TAB 2: QUẢN LÝ COMBO */}
            {activeTab === 'combos' && (
              <>
                {/* ── UNIFIED FILTER CARD (COMBO) ── */}
                <AdminFilterCard
                  searchPlaceholder="Tìm theo tên combo, mô tả món..."
                  searchValue={searchComboKeyword}
                  onSearchChange={setSearchComboKeyword}
                  onReset={() => {
                    setFilterComboStatus('')
                    setSearchComboKeyword('')
                  }}
                  hasActiveFilters={Boolean(filterComboStatus || searchComboKeyword)}
                  totalResults={filteredCombos.length}
                  filters={[
                    {
                      id: 'comboStatus',
                      label: 'Trạng thái',
                      value: filterComboStatus,
                      onChange: setFilterComboStatus,
                      defaultValue: '',
                      options: [
                        { value: '', label: 'Tất cả trạng thái', count: combos.length },
                        { value: 'ACTIVE', label: 'Hiển thị' },
                        { value: 'INACTIVE', label: 'Ẩn' },
                      ],
                    },
                  ]}
                />

                <div className="table-card">
                  {loading ? (
                    <div className="table-loading-state">
                      <div className="spinner" />
                      <p>Đang tải danh sách combo...</p>
                    </div>
                  ) : filteredCombos.length === 0 ? (
                    <div className="table-empty-state">
                      
                      <p>
                        {combos.length === 0
                          ? 'Chưa có Combo nào được tạo trong hệ thống.'
                          : 'Không tìm thấy Combo nào phù hợp với bộ lọc.'}
                      </p>
                      <button
                        className="btn-primary-large"
                        onClick={handleOpenCreateCombo}
                        style={{ marginTop: 14 }}
                      >
                        + Tạo Combo đầu tiên ngay
                      </button>
                    </div>
                  ) : (
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '48%' }}>Combo & Danh sách món bao gồm</th>
                          <th>Giá Combo</th>
                          <th>Trạng thái</th>
                          <th style={{ textAlign: 'right' }}>Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCombos.map((combo) => (
                          <tr
                            key={combo.id}
                            className="clickable-row"
                            onClick={() => handleOpenEditCombo(combo)}
                            style={{ cursor: 'pointer' }}
                            title="Bấm để xem chi tiết và chỉnh sửa combo"
                          >
                            <td>
                              <div className="menu-item-row-cell" style={{ alignItems: 'flex-start' }}>
                                <div className="item-thumb-wrapper" style={{ borderColor: 'rgba(239, 108, 0, 0.2)', marginTop: 4 }}>
                                  {combo.image ? (
                                    <img
                                      src={getImageFullUrl(combo.image)}
                                      alt={combo.name}
                                      className="item-thumb-img"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none'
                                        if (e.currentTarget.nextElementSibling) {
                                          e.currentTarget.nextElementSibling.style.display = 'flex'
                                        }
                                      }}
                                    />
                                  ) : null}
                                  <span
                                    className="item-thumb-empty"
                                    style={{ display: combo.image ? 'none' : 'flex' }}
                                  >
                                    Chưa có ảnh
                                  </span>
                                </div>
                                <div className="item-meta">
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                    <span className="item-name">{combo.name}</span>
                                    <span
                                      style={{
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        color: '#ef6c00',
                                        background: '#fff3e0',
                                        padding: '2px 6px',
                                        borderRadius: '6px',
                                      }}
                                    >
                                      COMBO
                                    </span>
                                  </div>
                                  {combo.description && (
                                    <span
                                      className="item-ingredients"
                                      title={combo.description}
                                      style={{ maxWidth: 380 }}
                                    >
                                      {combo.description}
                                    </span>
                                  )}
                                  {/* CÁC MÓN ĂN TRONG COMBO */}
                                  {combo.items && combo.items.length > 0 && (
                                    <div className="combo-dishes-tags">
                                      {combo.items.map((item, idx) => (
                                        <span key={idx} className="dish-pill-badge">
                                          <span className="qty">{item.quantity}x</span> {item.menuItemName}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="price" style={{ color: '#ef6c00', fontWeight: 800 }}>
                              {formatCurrency(combo.price)}
                            </td>
                            <td>
                              <span
                                className={`status-pill-badge ${combo.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'}`}
                              >
                                {combo.status === 'INACTIVE' ? 'Ẩn' : 'Hiển thị'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="actions-cell-wrapper">
                                <button
                                  className="action-btn"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleOpenEditCombo(combo)
                                  }}
                                  title="Sửa combo"
                                >
                                  Sửa
                                </button>
                                {combo.status === 'INACTIVE' ? (
                                  <button
                                    className="action-btn restore"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleRestoreCombo(combo)
                                    }}
                                    title="Hiển thị lại combo"
                                  >
                                    Hiển thị lại
                                  </button>
                                ) : (
                                  <button
                                    className="action-btn delete"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openDeleteConfirm('combo', combo)
                                    }}
                                    title="Ẩn combo"
                                  >
                                    Xóa
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}

            {/* TAB 3: DANH MỤC */}
            {activeTab === 'categories' && (
              <>
                {/* ── UNIFIED FILTER CARD (DANH MỤC) ── */}
                <AdminFilterCard
                  searchPlaceholder="Tìm theo tên danh mục, mô tả..."
                  searchValue={searchCategoryKeyword}
                  onSearchChange={setSearchCategoryKeyword}
                  onReset={() => {
                    setFilterCategoryStatus('')
                    setSearchCategoryKeyword('')
                  }}
                  hasActiveFilters={Boolean(filterCategoryStatus || searchCategoryKeyword)}
                  totalResults={filteredCategories.length}
                  filters={[
                    {
                      id: 'categoryStatus',
                      label: 'Trạng thái',
                      value: filterCategoryStatus,
                      onChange: setFilterCategoryStatus,
                      defaultValue: '',
                      options: [
                        { value: '', label: 'Tất cả trạng thái', count: categories.length },
                        { value: 'ACTIVE', label: 'Hiển thị', count: activeCategoriesCount },
                        { value: 'INACTIVE', label: 'Ẩn', count: categories.length - activeCategoriesCount },
                      ],
                    },
                  ]}
                />

                <div className="table-card">
                  {loading ? (
                    <div className="table-loading-state">
                      <div className="spinner" />
                      <p>Đang tải danh mục...</p>
                    </div>
                  ) : filteredCategories.length === 0 ? (
                    <div className="table-empty-state">
                      <p>Không tìm thấy danh mục nào phù hợp.</p>
                      <button
                        className="btn-primary-large"
                        onClick={handleOpenCreateCategory}
                        style={{ marginTop: 14 }}
                      >
                        + Thêm danh mục ngay
                      </button>
                    </div>
                  ) : (
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th style={{ width: '80px' }}>ID</th>
                          <th>Tên danh mục</th>
                          <th>Mô tả</th>
                          <th>Trạng thái</th>
                          <th style={{ textAlign: 'right' }}>Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCategories.map((cat) => (
                          <tr
                            key={cat.id}
                            className="clickable-row"
                            onClick={() => handleOpenEditCategory(cat)}
                            style={{ cursor: 'pointer' }}
                            title="Bấm để xem chi tiết và chỉnh sửa danh mục"
                          >
                            <td>
                              <strong>#{cat.id}</strong>
                            </td>
                            <td>
                              <strong style={{ color: '#1e3527', fontSize: '0.95rem' }}>
                                {cat.name}
                              </strong>
                            </td>
                            <td style={{ color: '#6a7e71' }}>{cat.description || '—'}</td>
                            <td>
                              <span
                                className={`status-pill-badge ${cat.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE'}`}
                              >
                                {cat.status === 'INACTIVE' ? 'Ẩn' : 'Hiển thị'}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div className="actions-cell-wrapper">
                                <button
                                  className="action-btn"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    handleOpenEditCategory(cat)
                                  }}
                                  title="Sửa danh mục"
                                >
                                  Sửa
                                </button>
                                {cat.status === 'INACTIVE' ? (
                                  <button
                                    className="action-btn restore"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleRestoreCategory(cat)
                                    }}
                                    title="Hiển thị lại danh mục"
                                  >
                                    Hiển thị lại
                                  </button>
                                ) : (
                                  <button
                                    className="action-btn delete"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openDeleteConfirm('category', cat)
                                    }}
                                    title="Ẩn danh mục"
                                  >
                                    Xóa
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* ========================================================
          MODAL XÁC NHẬN XÓA (CHUYỂN TRẠNG THÁI SANG ẨN)
          ======================================================== */}
      {deleteConfirm && (
        <div className="menu-modal-overlay" onClick={closeDeleteConfirm}>
          <div className="menu-dialog-confirm" onClick={(e) => e.stopPropagation()}>
            <div className="menu-dialog-warning-icon">!</div>
            <h3>
              {deleteConfirm.type === 'item' && `Xác nhận xóa món "${deleteConfirm.target?.name}"?`}
              {deleteConfirm.type === 'category' && `Xác nhận xóa danh mục "${deleteConfirm.target?.name}"?`}
              {deleteConfirm.type === 'combo' && `Xác nhận xóa combo "${deleteConfirm.target?.name}"?`}
            </h3>
            <p>
              {deleteConfirm.type === 'item' && 'Món ăn sẽ được chuyển sang trạng thái "Ẩn" và không hiển thị cho khách hàng. Bạn có thể khôi phục bất cứ lúc nào.'}
              {deleteConfirm.type === 'category' && 'Danh mục sẽ được chuyển sang trạng thái "Ẩn". Các món ăn thuộc danh mục vẫn được lưu trữ an toàn.'}
              {deleteConfirm.type === 'combo' && 'Combo sẽ được chuyển sang trạng thái "Ẩn" và tạm ngừng bán. Bạn có thể khôi phục bất cứ lúc nào.'}
            </p>
            <div className="menu-dialog-actions">
              <button
                type="button"
                className="menu-btn-cancel"
                onClick={closeDeleteConfirm}
                disabled={deleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="menu-btn-delete-confirm"
                onClick={handleConfirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Đang xử lý...' : 'Xác nhận xóa (Ẩn)'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================
          TOAST NOTIFICATION
          ======================================================== */}
      {toast && (
        <div className={`toast-notification ${toast.type}`}>
          
          <span>{toast.message}</span>
        </div>
      )}
    </AdminLayout>
  )
}

export default MenuPage
