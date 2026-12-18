package com.cateringbox.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class MealOrderCalculationTest {

  @Test
  void calculateServiceFee_handlesRoundingCapAndWaiver() {
    assertEquals(62_000, MealOrderService.calculateServiceFee(1_224_000L, 0));
    assertEquals(150_000, MealOrderService.calculateServiceFee(3_200_000L, 29));
    assertEquals(0, MealOrderService.calculateServiceFee(3_200_000L, 30));
    assertEquals(68_000, MealOrderService.calculateServiceFee(1_350_000L, 0));
    assertEquals(79_000, MealOrderService.calculateServiceFee(1_575_000L, 0));
    assertEquals(60_000, MealOrderService.calculateServiceFee(1_199_000L, 10));
  }

  @Test
  void calculateVatAmount_roundsHalfUpToNearestThousand() {
    assertEquals(81_000, MealOrderService.calculateVatAmount(1_006_250L));
    assertEquals(80_000, MealOrderService.calculateVatAmount(1_006_200L));
    assertEquals(113_000, MealOrderService.calculateVatAmount(1_418_000L));
    assertEquals(101_000, MealOrderService.calculateVatAmount(1_259_000L));
  }

  @Test
  void calculateFillRatePercent_roundsHalfUpAndHandlesZeroLimit() {
    assertEquals(38, MealOrderService.calculateFillRatePercent(90, 240));
    assertEquals(40, MealOrderService.calculateFillRatePercent(100, 250));
    assertEquals(0, MealOrderService.calculateFillRatePercent(50, 0));
    assertEquals(0, MealOrderService.calculateFillRatePercent(0, 250));
  }

  @Test
  void calculateAddedFee_appliesFullPriceForFirstTenAndNinetyPercentAfter() {
    assertEquals(200_000, MealOrderService.calculateAddedFee(40_000, 5));
    assertEquals(400_000, MealOrderService.calculateAddedFee(40_000, 10));
    assertEquals(472_000, MealOrderService.calculateAddedFee(40_000, 12));
    assertEquals(566_400, MealOrderService.calculateAddedFee(48_000, 12));
  }
}
