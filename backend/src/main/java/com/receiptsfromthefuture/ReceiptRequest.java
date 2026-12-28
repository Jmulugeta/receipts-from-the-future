package com.receiptsfromthefuture;

import java.math.BigDecimal;

public record ReceiptRequest(
        String item,
        BigDecimal price,
        BigDecimal hourlyPay,
        BigDecimal currentBalance,
        BigDecimal billsBeforePayday,
        BigDecimal savingsGoal,
        BigDecimal weeklySavings
) {}
