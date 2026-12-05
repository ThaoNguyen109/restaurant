package com.restaurant.restaurant_management.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class OrderResponse {

    private Long id;

    // Table info
    private Long tableId;
    private Integer tableNumber;
    private Integer tableCapacity;

    private String status;
    private BigDecimal totalAmount;
    private Long promotionId;
    private String promotionCode;
    private BigDecimal discountAmount;
    private BigDecimal finalAmount;
    private String note;
    private Long customerId;
    private String customerName;
    private String customerPhone;
    private String customerTier;
    private Integer pointsEarned;
    private Boolean pointsAwarded;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // Items
    private List<OrderItemResponse> items;
    private Integer totalItemCount;

    public OrderResponse() {
    }

    public OrderResponse(Long id, Long tableId, Integer tableNumber, Integer tableCapacity, String status,
                         BigDecimal totalAmount, String note, LocalDateTime createdAt, LocalDateTime updatedAt,
                         List<OrderItemResponse> items, Integer totalItemCount) {
        this.id = id;
        this.tableId = tableId;
        this.tableNumber = tableNumber;
        this.tableCapacity = tableCapacity;
        this.status = status;
        this.totalAmount = totalAmount;
        this.note = note;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
        this.items = items;
        this.totalItemCount = totalItemCount;
    }

    public static OrderResponseBuilder builder() {
        return new OrderResponseBuilder();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getTableId() {
        return tableId;
    }

    public void setTableId(Long tableId) {
        this.tableId = tableId;
    }

    public Integer getTableNumber() {
        return tableNumber;
    }

    public void setTableNumber(Integer tableNumber) {
        this.tableNumber = tableNumber;
    }

    public Integer getTableCapacity() {
        return tableCapacity;
    }

    public void setTableCapacity(Integer tableCapacity) {
        this.tableCapacity = tableCapacity;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public void setTotalAmount(BigDecimal totalAmount) {
        this.totalAmount = totalAmount;
    }

    public Long getPromotionId() {
        return promotionId;
    }

    public void setPromotionId(Long promotionId) {
        this.promotionId = promotionId;
    }

    public String getPromotionCode() {
        return promotionCode;
    }

    public void setPromotionCode(String promotionCode) {
        this.promotionCode = promotionCode;
    }

    public BigDecimal getDiscountAmount() {
        return discountAmount;
    }

    public void setDiscountAmount(BigDecimal discountAmount) {
        this.discountAmount = discountAmount;
    }

    public BigDecimal getFinalAmount() {
        return finalAmount;
    }

    public void setFinalAmount(BigDecimal finalAmount) {
        this.finalAmount = finalAmount;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public List<OrderItemResponse> getItems() {
        return items;
    }

    public void setItems(List<OrderItemResponse> items) {
        this.items = items;
    }

    public Integer getTotalItemCount() {
        return totalItemCount;
    }

    public void setTotalItemCount(Integer totalItemCount) {
        this.totalItemCount = totalItemCount;
    }

    public Long getCustomerId() { return customerId; }
    public void setCustomerId(Long customerId) { this.customerId = customerId; }

    public String getCustomerName() { return customerName; }
    public void setCustomerName(String customerName) { this.customerName = customerName; }

    public String getCustomerPhone() { return customerPhone; }
    public void setCustomerPhone(String customerPhone) { this.customerPhone = customerPhone; }

    public String getCustomerTier() { return customerTier; }
    public void setCustomerTier(String customerTier) { this.customerTier = customerTier; }

    public Integer getPointsEarned() { return pointsEarned; }
    public void setPointsEarned(Integer pointsEarned) { this.pointsEarned = pointsEarned; }

    public Boolean getPointsAwarded() { return pointsAwarded; }
    public void setPointsAwarded(Boolean pointsAwarded) { this.pointsAwarded = pointsAwarded; }

    public static class OrderResponseBuilder {
        private Long id;
        private Long tableId;
        private Integer tableNumber;
        private Integer tableCapacity;
        private String status;
        private BigDecimal totalAmount;
        private Long promotionId;
        private String promotionCode;
        private BigDecimal discountAmount;
        private BigDecimal finalAmount;
        private String note;
        private Long customerId;
        private String customerName;
        private String customerPhone;
        private String customerTier;
        private Integer pointsEarned;
        private Boolean pointsAwarded;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
        private List<OrderItemResponse> items;
        private Integer totalItemCount;

        public OrderResponseBuilder id(Long id) {
            this.id = id;
            return this;
        }

        public OrderResponseBuilder tableId(Long tableId) {
            this.tableId = tableId;
            return this;
        }

        public OrderResponseBuilder tableNumber(Integer tableNumber) {
            this.tableNumber = tableNumber;
            return this;
        }

        public OrderResponseBuilder tableCapacity(Integer tableCapacity) {
            this.tableCapacity = tableCapacity;
            return this;
        }

        public OrderResponseBuilder status(String status) {
            this.status = status;
            return this;
        }

        public OrderResponseBuilder totalAmount(BigDecimal totalAmount) {
            this.totalAmount = totalAmount;
            return this;
        }

        public OrderResponseBuilder promotionId(Long promotionId) {
            this.promotionId = promotionId;
            return this;
        }

        public OrderResponseBuilder promotionCode(String promotionCode) {
            this.promotionCode = promotionCode;
            return this;
        }

        public OrderResponseBuilder discountAmount(BigDecimal discountAmount) {
            this.discountAmount = discountAmount;
            return this;
        }

        public OrderResponseBuilder finalAmount(BigDecimal finalAmount) {
            this.finalAmount = finalAmount;
            return this;
        }

        public OrderResponseBuilder note(String note) {
            this.note = note;
            return this;
        }

        public OrderResponseBuilder createdAt(LocalDateTime createdAt) {
            this.createdAt = createdAt;
            return this;
        }

        public OrderResponseBuilder updatedAt(LocalDateTime updatedAt) {
            this.updatedAt = updatedAt;
            return this;
        }

        public OrderResponseBuilder items(List<OrderItemResponse> items) {
            this.items = items;
            return this;
        }

        public OrderResponseBuilder totalItemCount(Integer totalItemCount) {
            this.totalItemCount = totalItemCount;
            return this;
        }

        public OrderResponseBuilder customerId(Long customerId) {
            this.customerId = customerId;
            return this;
        }

        public OrderResponseBuilder customerName(String customerName) {
            this.customerName = customerName;
            return this;
        }

        public OrderResponseBuilder customerPhone(String customerPhone) {
            this.customerPhone = customerPhone;
            return this;
        }

        public OrderResponseBuilder customerTier(String customerTier) {
            this.customerTier = customerTier;
            return this;
        }

        public OrderResponseBuilder pointsEarned(Integer pointsEarned) {
            this.pointsEarned = pointsEarned;
            return this;
        }

        public OrderResponseBuilder pointsAwarded(Boolean pointsAwarded) {
            this.pointsAwarded = pointsAwarded;
            return this;
        }

        public OrderResponse build() {
            OrderResponse resp = new OrderResponse(id, tableId, tableNumber, tableCapacity, status, totalAmount, note, createdAt, updatedAt, items, totalItemCount);
            resp.setPromotionId(promotionId);
            resp.setPromotionCode(promotionCode);
            resp.setDiscountAmount(discountAmount != null ? discountAmount : BigDecimal.ZERO);
            resp.setFinalAmount(finalAmount != null ? finalAmount : totalAmount);
            resp.setCustomerId(customerId);
            resp.setCustomerName(customerName);
            resp.setCustomerPhone(customerPhone);
            resp.setCustomerTier(customerTier);
            resp.setPointsEarned(pointsEarned != null ? pointsEarned : 0);
            resp.setPointsAwarded(Boolean.TRUE.equals(pointsAwarded));
            return resp;
        }
    }
}
