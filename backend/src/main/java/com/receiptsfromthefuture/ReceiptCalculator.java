package com.receiptsfromthefuture;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Pure calculation rules. No I/O, persistence, or logging. */
public class ReceiptCalculator {
    private static final BigDecimal DEFAULT_PAY = new BigDecimal("17.00");
    private static final BigDecimal DEFAULT_WORK_HOURS_PER_DAY = new BigDecimal("8.00");
    private static final BigDecimal TIGHT_THRESHOLD = new BigDecimal("50.00");

    public ReceiptResult calculate(ReceiptRequest request) {
        validate(request);
        BigDecimal pay = request.hourlyPay() == null ? DEFAULT_PAY : request.hourlyPay();
        BigDecimal workHoursPerDay = request.workHoursPerDay() == null ? DEFAULT_WORK_HOURS_PER_DAY : request.workHoursPerDay();
        BigDecimal hours = request.price().divide(pay, 6, RoundingMode.HALF_UP);
        BigDecimal workDays = hours.divide(workHoursPerDay, 2, RoundingMode.HALF_UP);

        BigDecimal remaining = null;
        BigDecimal remainingIfWalkedAway = null;
        String status = null;
        if (request.currentBalance() != null && request.billsBeforePayday() != null) {
            remainingIfWalkedAway = request.currentBalance()
                    .subtract(request.billsBeforePayday())
                    .setScale(2, RoundingMode.HALF_UP);
            remaining = remainingIfWalkedAway
                    .subtract(request.price())
                    .setScale(2, RoundingMode.HALF_UP);
            status = remaining.signum() < 0 ? "OVERDRAWN"
                    : remaining.compareTo(TIGHT_THRESHOLD) < 0 ? "TIGHT" : "SAFE";
        }

        BigDecimal weeksDelayed = null;
        if (request.savingsGoal() != null && request.weeklySavings() != null) {
            if (request.weeklySavings().signum() > 0) {
                weeksDelayed = request.price().divide(request.weeklySavings(), 0, RoundingMode.CEILING);
            }
        }

        BigDecimal remainingToGoal = null;
        BigDecimal remainingToGoalAfterPurchase = null;
        BigDecimal goalDaysWithoutPurchase = null;
        BigDecimal goalDaysWithPurchase = null;
        BigDecimal goalDelayDays = null;
        if (request.savingsGoal() != null && request.currentSavings() != null) {
            remainingToGoal = request.savingsGoal().subtract(request.currentSavings())
                    .max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            remainingToGoalAfterPurchase = request.savingsGoal().subtract(request.currentSavings())
                    .add(request.price()).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            if (request.weeklySavings() != null && request.weeklySavings().signum() > 0) {
                goalDaysWithoutPurchase = remainingToGoal.multiply(new BigDecimal("7"))
                        .divide(request.weeklySavings(), 0, RoundingMode.CEILING);
                goalDaysWithPurchase = remainingToGoalAfterPurchase.multiply(new BigDecimal("7"))
                        .divide(request.weeklySavings(), 0, RoundingMode.CEILING);
                goalDelayDays = goalDaysWithPurchase.subtract(goalDaysWithoutPurchase);
            }
        }

        return new ReceiptResult(request.item().trim(), request.price(), pay, hours,
                remaining, remainingIfWalkedAway, status, request.savingsGoal(), weeksDelayed,
                noteFor(hours, status, weeksDelayed), workHoursPerDay, workDays,
                request.currentSavings(), remainingToGoal, remainingToGoalAfterPurchase,
                goalDaysWithoutPurchase, goalDaysWithPurchase, goalDelayDays);
    }

    private String noteFor(BigDecimal hours, String status, BigDecimal weeksDelayed) {
        if ("OVERDRAWN".equals(status)) return "Future You says: your balance is doing a dramatic faint. Maybe pause this one.";
        if ("TIGHT".equals(status)) return "Future You says: it fits, but your wallet may request a quiet weekend.";
        if (weeksDelayed != null && weeksDelayed.compareTo(BigDecimal.ZERO) > 0)
            return "Future You says: that goal just moved a little farther down the calendar.";
        if (hours.compareTo(new BigDecimal("8")) >= 0) return "Future You says: that’s a whole shift and then some. Bring snacks.";
        return "Future You says: thanks for checking in before checkout.";
    }

    private void validate(ReceiptRequest request) {
        if (request == null) throw new IllegalArgumentException("Enter an item and price.");
        if (request.item() == null || request.item().isBlank()) throw new IllegalArgumentException("Enter an item name.");
        if (request.item().trim().length() > 80) throw new IllegalArgumentException("Keep the item name to 80 characters or fewer.");
        if (request.price() == null) throw new IllegalArgumentException("Enter a price.");
        if (request.price().signum() <= 0) throw new IllegalArgumentException("Price must be greater than zero.");
        if (request.hourlyPay() != null && request.hourlyPay().signum() <= 0) throw new IllegalArgumentException("Hourly pay must be greater than zero.");
        if (request.currentBalance() != null && request.currentBalance().signum() < 0) throw new IllegalArgumentException("Current balance must be zero or more.");
        if (request.billsBeforePayday() != null && request.billsBeforePayday().signum() < 0) throw new IllegalArgumentException("Bills before payday must be zero or more.");
        if (request.savingsGoal() != null && request.savingsGoal().signum() < 0) throw new IllegalArgumentException("Savings goal must be zero or more.");
        if (request.weeklySavings() != null && request.weeklySavings().signum() < 0) throw new IllegalArgumentException("Weekly savings must be zero or more.");
        if (request.currentSavings() != null && request.currentSavings().signum() < 0) throw new IllegalArgumentException("Current savings must be zero or more.");
        if (request.workHoursPerDay() != null && request.workHoursPerDay().signum() <= 0) throw new IllegalArgumentException("Work hours per day must be greater than zero.");
    }
}
