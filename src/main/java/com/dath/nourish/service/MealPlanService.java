package com.dath.nourish.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.dath.nourish.common.error.ErrorCode;
import com.dath.nourish.common.error.ValidationErrorDetail;
import com.dath.nourish.common.exception.ApiException;
import com.dath.nourish.dto.request.mealplan.CreateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.GenerateRecommendationRequest;
import com.dath.nourish.dto.request.mealplan.PlannedMealInput;
import com.dath.nourish.dto.request.mealplan.UpdateMealPlanRequest;
import com.dath.nourish.dto.request.mealplan.UpdatePlannedMealRequest;
import com.dath.nourish.dto.response.mealplan.MealAlternativeResponse;
import com.dath.nourish.dto.response.mealplan.MealAlternativesResponse;
import com.dath.nourish.dto.response.mealplan.MealPlanConstraintDetail;
import com.dath.nourish.dto.response.mealplan.MealPlanDetailResponse;
import com.dath.nourish.dto.response.mealplan.MealPlanResponse;
import com.dath.nourish.dto.response.mealplan.RecommendationResponse;
import com.dath.nourish.entity.Food;
import com.dath.nourish.entity.FoodPreference;
import com.dath.nourish.entity.FoodRecord;
import com.dath.nourish.entity.MealPlan;
import com.dath.nourish.entity.NutritionGoal;
import com.dath.nourish.entity.PlannedMeal;
import com.dath.nourish.enums.CreationType;
import com.dath.nourish.enums.MealType;
import com.dath.nourish.enums.PreferenceType;
import com.dath.nourish.enums.Status;
import com.dath.nourish.mapper.MealPlanMapper;
import com.dath.nourish.repository.EndUserRepository;
import com.dath.nourish.repository.FoodPreferenceRepository;
import com.dath.nourish.repository.FoodRecordRepository;
import com.dath.nourish.repository.FoodRepository;
import com.dath.nourish.repository.MealPlanRepository;
import com.dath.nourish.repository.NutritionGoalRepository;
import com.dath.nourish.repository.PlannedMealRepository;
import com.dath.nourish.service.nutrition.MealRecommender;
import com.dath.nourish.service.nutrition.MealRecommender.Pick;
import com.dath.nourish.service.nutrition.NutritionValues;

import lombok.RequiredArgsConstructor;

/**
 * UC-06 Create Meal Plan and UC-07 Manage Meal Plans (FR-07 to FR-11).
 * <p>
 * Each date has at most one ACTIVE plan (the one the Home screen follows); creating a plan for a
 * date makes it the active one and older plans of that date become INACTIVE. Saving a plan checks it
 * against the user's dietary constraints: allergies are rejected (disliked foods only warn),
 * and so is a plan whose calories exceed the daily target by more than {@value #CALORIE_TOLERANCE_PERCENT}%.
 * Every lookup is scoped to the authenticated user, so other users' plans are reported as 404.
 */
@Service
@RequiredArgsConstructor
public class MealPlanService {

    static final int CALORIE_TOLERANCE_PERCENT = 10;
    static final int MAX_ALTERNATIVES = 5;
    static final List<MealType> DEFAULT_SLOTS =
            List.of(MealType.BREAKFAST, MealType.LUNCH, MealType.SNACK, MealType.DINNER);

    private final MealPlanRepository planRepository;
    private final PlannedMealRepository plannedMealRepository;
    private final FoodRepository foodRepository;
    private final FoodRecordRepository recordRepository;
    private final FoodPreferenceRepository preferenceRepository;
    private final NutritionGoalRepository goalRepository;
    private final EndUserRepository endUserRepository;
    private final MealPlanMapper mapper;
    private final MealRecommender recommender;

    // ---------------------------------------------------------------- recommendations

    @Transactional(readOnly = true)
    public RecommendationResponse recommend(Long userId, GenerateRecommendationRequest request) {
        NutritionGoal goal = findGoal(userId);
        if (goal == null) {
            throw new ApiException(ErrorCode.NUTRITION_GOAL_NOT_FOUND);
        }
        Preferences prefs = loadPreferences(userId);
        List<Food> candidates = foodRepository.findByIsActiveTrueOrderByFoodIdAsc().stream()
                .filter(f -> !prefs.excluded().contains(f.getFoodId()))
                .toList();
        if (candidates.isEmpty()) {
            throw new ApiException(ErrorCode.NO_SUITABLE_FOODS);
        }
        List<MealType> slots = request.mealSlots() == null || request.mealSlots().isEmpty()
                ? DEFAULT_SLOTS : request.mealSlots();
        List<Pick> picks = recommender.recommend(slots, candidates, prefs.preferred(),
                MealPlanMapper.targetValues(goal), recommendationSeed(request.date()));

        NutritionValues total = NutritionValues.ZERO;
        for (Pick pick : picks) {
            total = total.plus(pick.nutrition());
        }
        return new RecommendationResponse(
                request.date(),
                mapper.toNutrition(total),
                mapper.toTarget(goal),
                picks.stream().map(mapper::toRecommended).toList());
    }

    // ---------------------------------------------------------------- read

    /** Plans of one day, of a period, or all plans (newest date first). */
    @Transactional(readOnly = true)
    public List<MealPlanResponse> getPlans(Long userId, LocalDate date, LocalDate from, LocalDate to) {
        List<MealPlan> plans;
        if (date != null) {
            plans = planRepository.findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                    userId, date, date);
        } else if (from != null || to != null) {
            LocalDate start = from != null ? from : LocalDate.of(1970, 1, 1);
            LocalDate end = to != null ? to : LocalDate.of(9999, 12, 31);
            if (start.isAfter(end)) {
                throw new ApiException(ErrorCode.INVALID_DATE_RANGE, List.of(
                        new ValidationErrorDetail("from", "'from' must not be after 'to'.")));
            }
            plans = planRepository.findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(
                    userId, start, end);
        } else {
            plans = planRepository.findByEndUser_EndUserIdOrderByPlanDateDescPlanIdDesc(userId);
        }
        if (plans.isEmpty()) {
            return List.of();
        }
        Map<Long, List<PlannedMeal>> mealsByPlan = plannedMealRepository
                .findByMealPlan_PlanIdIn(plans.stream().map(MealPlan::getPlanId).toList())
                .stream()
                .collect(Collectors.groupingBy(m -> m.getMealPlan().getPlanId()));
        return plans.stream()
                .map(p -> mapper.toSummary(p, mealsByPlan.getOrDefault(p.getPlanId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public MealPlanDetailResponse getPlan(Long userId, Long planId) {
        MealPlan plan = findOwnedPlan(userId, planId);
        return toDetail(userId, plan);
    }

    // ---------------------------------------------------------------- create / update / delete

    @Transactional
    public MealPlanDetailResponse createPlan(Long userId, CreateMealPlanRequest request) {
        List<PlannedMeal> items = buildItems(request.meals(), Map.of());
        validateConstraints(userId, items);

        MealPlan plan = new MealPlan();
        plan.setEndUser(endUserRepository.getReferenceById(userId));
        plan.setName(request.name() != null && !request.name().isBlank()
                ? request.name().trim() : defaultName(userId, request.creationType()));
        plan.setPlanDate(request.date());
        plan.setCreationType(request.creationType().name());
        if (request.date() != null) {
            activateForDate(userId, plan, request.date());
        } else {
            // Saved to the list only; the user applies it to a day later.
            plan.setStatus(Status.INACTIVE.name());
        }
        MealPlan saved = planRepository.save(plan);

        items.forEach(item -> item.setMealPlan(saved));
        plannedMealRepository.saveAll(items);
        return toDetail(userId, saved);
    }

    @Transactional
    public MealPlanDetailResponse updatePlan(Long userId, Long planId, UpdateMealPlanRequest request) {
        MealPlan plan = findOwnedPlan(userId, planId);
        if (request.name() != null) {
            plan.setName(request.name().trim());
        }
        if (request.date() != null && !request.date().equals(plan.getPlanDate())) {
            LocalDate oldDate = plan.getPlanDate();
            boolean wasActive = Status.ACTIVE.name().equals(plan.getStatus());
            plan.setPlanDate(request.date());
            activateForDate(userId, plan, request.date());
            if (wasActive && oldDate != null) {
                promoteLatest(userId, oldDate, plan.getPlanId());
            }
        }

        if (request.meals() != null) {
            List<PlannedMeal> existing = plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(planId);
            Map<Long, PlannedMeal> existingById = new HashMap<>();
            existing.forEach(m -> existingById.put(m.getPlanItemId(), m));

            for (PlannedMealInput input : request.meals()) {
                if (input.id() != null && !existingById.containsKey(input.id())) {
                    throw new ApiException(ErrorCode.PLANNED_MEAL_NOT_FOUND, List.of(new ValidationErrorDetail(
                            "meals", "Planned meal " + input.id() + " does not belong to this plan.")));
                }
            }
            List<PlannedMeal> items = buildItems(request.meals(), existingById);
            validateConstraints(userId, items);

            Set<Long> keptIds = new HashSet<>();
            items.forEach(item -> {
                if (item.getPlanItemId() != null) {
                    keptIds.add(item.getPlanItemId());
                }
                item.setMealPlan(plan);
            });
            List<PlannedMeal> removed = existing.stream()
                    .filter(m -> !keptIds.contains(m.getPlanItemId()))
                    .toList();
            deletePlannedMeals(removed);
            plannedMealRepository.saveAll(items);
        }
        planRepository.save(plan);
        return toDetail(userId, plan);
    }

    /**
     * Applies a plan without mutating its reusable template. Every applied date
     * owns separate PlannedMeal ids; applying the same template/date again reuses the copy.
     */
    @Transactional
    public MealPlanDetailResponse applyPlan(Long userId, Long planId, LocalDate date) {
        return applyPlan(userId, planId, date, false);
    }

    @Transactional
    public MealPlanDetailResponse applyPlan(
            Long userId, Long planId, LocalDate date, boolean confirmReplace) {
        MealPlan plan = findOwnedPlan(userId, planId);
        if (date == null) {
            throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(
                    new ValidationErrorDetail("date", "An application date is required.")));
        }
        if (date.equals(plan.getPlanDate()) && plan.getPlanDate() != null) {
            List<MealPlan> activePlans = planRepository
                    .findByEndUser_EndUserIdAndPlanDateAndStatus(userId, date, Status.ACTIVE.name());
            MealPlan otherActivePlan = activePlans.stream()
                    .filter(active -> !active.getPlanId().equals(plan.getPlanId()))
                    .findFirst()
                    .orElse(null);
            List<FoodRecord> keptRecords = otherActivePlan != null
                    ? replaceActivePlanRecords(userId, otherActivePlan, confirmReplace)
                    : List.of();
            if (!Status.ACTIVE.name().equals(plan.getStatus()) || otherActivePlan != null) {
                activateForDate(userId, plan, date);
                planRepository.save(plan);
            }
            relinkEatenRecords(userId, keptRecords, plan.getPlanId(),
                    plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(plan.getPlanId()));
            return toDetail(userId, plan);
        }

        // A dated plan may itself be a copy; link subsequent applications
        // back to its template while retaining the selected plan's contents.
        MealPlan template = plan.getTemplatePlan() != null ? plan.getTemplatePlan() : plan;
        var existing = planRepository.findFirstByEndUser_EndUserIdAndTemplatePlan_PlanIdAndPlanDateOrderByPlanIdDesc(
                userId, template.getPlanId(), date);

        MealPlan activePlan = planRepository
                .findByEndUser_EndUserIdAndPlanDateAndStatus(userId, date, Status.ACTIVE.name())
                .stream()
                .filter(active -> existing.isEmpty()
                        || !active.getPlanId().equals(existing.get().getPlanId()))
                .findFirst()
                .orElse(null);

        List<FoodRecord> keptRecords = activePlan != null
                ? replaceActivePlanRecords(userId, activePlan, confirmReplace)
                : List.of();

        if (existing.isPresent()) {
            MealPlan applied = existing.get();
            activateForDate(userId, applied, date);
            planRepository.save(applied);
            relinkEatenRecords(userId, keptRecords, applied.getPlanId(),
                    plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(applied.getPlanId()));
            return toDetail(userId, applied);
        }

        MealPlan copy = new MealPlan();
        copy.setEndUser(plan.getEndUser());
        copy.setName(plan.getName());
        copy.setCreationType(plan.getCreationType());
        copy.setTemplatePlan(template);
        copy.setTemplateSourceId(template.getPlanId());
        copy.setPlanDate(date);
        activateForDate(userId, copy, date);
        MealPlan savedCopy = planRepository.save(copy);

        List<PlannedMeal> items = new ArrayList<>();
        for (PlannedMeal source : plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(planId)) {
            PlannedMeal item = new PlannedMeal();
            item.setMealPlan(savedCopy);
            item.setFood(source.getFood());
            item.setCustomFoodName(source.getCustomFoodName());
            item.setManualEnergy(source.getManualEnergy());
            item.setManualProtein(source.getManualProtein());
            item.setManualCarb(source.getManualCarb());
            item.setManualFat(source.getManualFat());
            item.setMealType(source.getMealType());
            item.setServings(source.getServings());
            items.add(item);
        }
        plannedMealRepository.saveAll(items);
        relinkEatenRecords(userId, keptRecords, null, items);
        return toDetail(userId, savedCopy);
    }

    /**
     * Removes the unchecked records of the plan being replaced and returns the checked
     * (eaten) records, which are always kept: they are what the user really ate.
     */
    private List<FoodRecord> replaceActivePlanRecords(
            Long userId, MealPlan activePlan, boolean confirmReplace) {
        List<PlannedMeal> meals = plannedMealRepository
                .findByMealPlan_PlanIdOrderByPlanItemIdAsc(activePlan.getPlanId());
        List<FoodRecord> records = recordRepository
                .findByPlannedMeal_MealPlan_PlanIdAndEndUser_EndUserIdAndIsDeletedFalse(
                        activePlan.getPlanId(), userId);

        Set<Long> checkedMealIds = records.stream()
                .filter(FoodRecord::isEaten)
                .map(record -> record.getPlannedMeal().getPlanItemId())
                .collect(Collectors.toSet());

        if (!meals.isEmpty() && checkedMealIds.size() >= meals.size()) {
            throw new ApiException(ErrorCode.PLAN_ALREADY_RECORDED);
        }

        if (!checkedMealIds.isEmpty() && !confirmReplace) {
            throw new ApiException(ErrorCode.PLAN_REPLACEMENT_CONFIRMATION_REQUIRED);
        }

        List<FoodRecord> uncheckedRecords = records.stream()
                .filter(record -> !record.isEaten())
                .toList();
        uncheckedRecords.forEach(record -> record.setDeleted(true));
        if (!uncheckedRecords.isEmpty()) {
            recordRepository.saveAll(uncheckedRecords);
        }
        return records.stream().filter(FoodRecord::isEaten).toList();
    }

    /**
     * Moves meals already eaten from the replaced plan onto the identical meal (same meal
     * slot and same food) of the newly applied plan, so that meal shows as logged instead
     * of pending and ticking it does not record the same food twice. Eaten records without
     * an identical meal in the new plan stay as they are.
     *
     * @param newPlanId the applied plan if it may already have records, or null for a fresh copy
     */
    private void relinkEatenRecords(
            Long userId, List<FoodRecord> eatenRecords, Long newPlanId, List<PlannedMeal> newMeals) {
        if (eatenRecords.isEmpty() || newMeals.isEmpty()) {
            return;
        }
        Set<Long> takenMealIds = new HashSet<>();
        if (newPlanId != null) {
            recordRepository
                    .findByPlannedMeal_MealPlan_PlanIdAndEndUser_EndUserIdAndIsDeletedFalse(newPlanId, userId)
                    .forEach(record -> takenMealIds.add(record.getPlannedMeal().getPlanItemId()));
        }
        Set<PlannedMeal> usedMeals = new HashSet<>();
        List<FoodRecord> relinked = new ArrayList<>();
        for (FoodRecord record : eatenRecords) {
            newMeals.stream()
                    .filter(meal -> !usedMeals.contains(meal)
                            && (meal.getPlanItemId() == null || !takenMealIds.contains(meal.getPlanItemId())))
                    .filter(meal -> sameMeal(record, meal))
                    .findFirst()
                    .ifPresent(meal -> {
                        usedMeals.add(meal);
                        record.setPlannedMeal(meal);
                        relinked.add(record);
                    });
        }
        if (!relinked.isEmpty()) {
            recordRepository.saveAll(relinked);
        }
    }

    private static boolean sameMeal(FoodRecord record, PlannedMeal meal) {
        String recordSlot = record.getMealType() != null ? record.getMealType()
                : record.getPlannedMeal() != null ? record.getPlannedMeal().getMealType() : null;
        if (recordSlot == null || !recordSlot.equalsIgnoreCase(meal.getMealType())) {
            return false;
        }
        if (record.getFood() != null || meal.getFood() != null) {
            return record.getFood() != null && meal.getFood() != null
                    && Objects.equals(record.getFood().getFoodId(), meal.getFood().getFoodId());
        }
        return record.getFoodName() != null && meal.getCustomFoodName() != null
                && record.getFoodName().trim().equalsIgnoreCase(meal.getCustomFoodName().trim());
    }

    @Transactional
    public void deletePlan(Long userId, Long planId) {
        MealPlan plan = findOwnedPlan(userId, planId);
        for (MealPlan applied : planRepository.findByTemplatePlan_PlanIdAndEndUser_EndUserId(planId, userId)) {
            if (applied.getTemplateSourceId() == null) {
                applied.setTemplateSourceId(planId);
            }
            applied.setTemplatePlan(null);
            planRepository.save(applied);
        }
        boolean wasActive = Status.ACTIVE.name().equals(plan.getStatus());
        LocalDate date = plan.getPlanDate();
        deletePlannedMeals(plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(planId));
        planRepository.delete(plan);
        planRepository.flush();
        if (wasActive && date != null) {
            promoteLatest(userId, date, planId);
        }
    }

    // ---------------------------------------------------------------- single planned meal

    @Transactional(readOnly = true)
    public MealAlternativesResponse getAlternatives(Long userId, Long planId, Long mealId) {
        findOwnedPlan(userId, planId);
        PlannedMeal meal = findMealOfPlan(userId, planId, mealId);
        Preferences prefs = loadPreferences(userId);

        Set<Long> excluded = new HashSet<>(prefs.excluded());
        plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(planId)
                .stream().filter(m -> m.getFood() != null)
                .forEach(m -> excluded.add(m.getFood().getFoodId()));

        NutritionValues current = mapper.nutritionOf(meal);
        List<Pick> picks = recommender.alternatives(MealType.valueOf(meal.getMealType()), current,
                foodRepository.findByIsActiveTrueOrderByFoodIdAsc(), excluded, prefs.preferred(),
                MAX_ALTERNATIVES);
        List<MealAlternativeResponse> alternatives = picks.stream()
                .map(p -> mapper.toAlternative(p, current, prefs.preferred().contains(p.food().getFoodId())))
                .toList();
        return new MealAlternativesResponse(mapper.toCurrentMeal(meal), alternatives);
    }

    @Transactional
    public MealPlanDetailResponse updatePlannedMeal(Long userId, Long planId, Long mealId,
                                                    UpdatePlannedMealRequest request) {
        MealPlan plan = findOwnedPlan(userId, planId);
        PlannedMeal meal = findMealOfPlan(userId, planId, mealId);
        if (request.foodId() != null) {
            meal.setFood(findActiveFood(request.foodId(), "foodId"));
            clearManualFood(meal);
        }
        if (request.servings() != null) {
            meal.setServings(request.servings());
        }
        if (request.slot() != null) {
            meal.setMealType(request.slot().name());
        }
        List<PlannedMeal> all = plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(planId).stream()
                .map(m -> m.getPlanItemId().equals(meal.getPlanItemId()) ? meal : m)
                .toList();
        validateConstraints(userId, all);
        plannedMealRepository.save(meal);
        return toDetail(userId, plan);
    }

    // ---------------------------------------------------------------- helpers

    private MealPlanDetailResponse toDetail(Long userId, MealPlan plan) {
        List<PlannedMeal> meals = plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(plan.getPlanId());
        MealPlan sourceTemplate = plan.getTemplatePlan();
        Long sourceTemplateId = sourceTemplate != null
                ? sourceTemplate.getPlanId()
                : plan.getTemplateSourceId();
        boolean templateDeleted = sourceTemplateId != null && sourceTemplate == null;
        boolean templateModified = sourceTemplate != null && (
                !Objects.equals(plan.getName(), sourceTemplate.getName())
                        || !snapshotOf(meals).equals(snapshotOf(
                                plannedMealRepository.findByMealPlan_PlanIdOrderByPlanItemIdAsc(
                                        sourceTemplate.getPlanId()))));

        return mapper.toDetail(
                plan, meals, findGoal(userId), sourceTemplateId, templateModified, templateDeleted);
    }

    private static Map<PlannedMealSnapshot, Long> snapshotOf(List<PlannedMeal> meals) {
        return meals.stream().map(meal -> new PlannedMealSnapshot(
                        meal.getMealType(),
                        meal.getFood() == null ? null : meal.getFood().getFoodId(),
                        meal.getCustomFoodName(),
                        normalized(meal.getServings()),
                        normalized(meal.getManualEnergy()),
                        normalized(meal.getManualProtein()),
                        normalized(meal.getManualCarb()),
                        normalized(meal.getManualFat())))
                .collect(Collectors.groupingBy(snapshot -> snapshot, Collectors.counting()));
    }

    private static BigDecimal normalized(BigDecimal value) {
        return value == null ? null : value.stripTrailingZeros();
    }

    private record PlannedMealSnapshot(
            String mealType,
            Long foodId,
            String customFoodName,
            BigDecimal servings,
            BigDecimal manualEnergy,
            BigDecimal manualProtein,
            BigDecimal manualCarb,
            BigDecimal manualFat) {
    }

    /** Plan foods can be catalog foods or local manual entries (not global Food rows). */
    private List<PlannedMeal> buildItems(List<PlannedMealInput> inputs, Map<Long, PlannedMeal> existingById) {
        List<PlannedMeal> items = new ArrayList<>();
        for (int i = 0; i < inputs.size(); i++) {
            PlannedMealInput input = inputs.get(i);
            PlannedMeal item = input.id() != null ? existingById.get(input.id()) : new PlannedMeal();
            if (input.foodId() != null) {
                if (input.manualNutrition() != null || input.customFoodName() != null) {
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                            "meals[" + i + "]", "Choose either catalog food or manual food.")));
                }
                Food food = item.getFood() != null && item.getFood().getFoodId().equals(input.foodId())
                        ? item.getFood() : findActiveFood(input.foodId(), "meals[" + i + "].foodId");
                item.setFood(food);
                clearManualFood(item);
            } else {
                if (input.customFoodName() == null || input.customFoodName().isBlank()
                        || input.manualNutrition() == null) {
                    throw new ApiException(ErrorCode.VALIDATION_ERROR, List.of(new ValidationErrorDetail(
                            "meals[" + i + "]", "Manual food name and nutrition are required.")));
                }
                item.setFood(null);
                item.setCustomFoodName(input.customFoodName().trim());
                item.setManualEnergy(input.manualNutrition().calories());
                item.setManualProtein(zero(input.manualNutrition().proteinGrams()));
                item.setManualCarb(zero(input.manualNutrition().carbohydrateGrams()));
                item.setManualFat(zero(input.manualNutrition().fatGrams()));
            }
            item.setMealType(input.slot().name());
            item.setServings(input.servings());
            items.add(item);
        }
        return items;
    }

    private static BigDecimal zero(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }

    private static void clearManualFood(PlannedMeal item) {
        item.setCustomFoodName(null);
        item.setManualEnergy(null);
        item.setManualProtein(null);
        item.setManualCarb(null);
        item.setManualFat(null);
    }

    /** Rejects allergies and plans far above the calorie target (422); disliked foods only warn. */
    private void validateConstraints(Long userId, List<PlannedMeal> items) {
        Preferences prefs = loadPreferences(userId);
        List<MealPlanConstraintDetail> violations = new ArrayList<>();
        Set<Long> reported = new HashSet<>();
        // Database ID matching is reliable. For manually typed foods, use a
        // conservative name match to prevent obvious allergy bypasses.
        List<FoodPreference> knownAllergies = preferenceRepository.findByEndUser_EndUserId(userId)
                .stream().filter(p -> PreferenceType.ALLERGY.name().equals(p.getType())).toList();
        for (PlannedMeal item : items) {
            if (item.getFood() == null) {
                String typed = item.getCustomFoodName().trim().toLowerCase(java.util.Locale.ROOT);
                for (FoodPreference allergy : knownAllergies) {
                    String excludedName = allergy.getFood().getFoodName().trim().toLowerCase(java.util.Locale.ROOT);
                    if (typed.equals(excludedName) || typed.contains(excludedName)) {
                        violations.add(new MealPlanConstraintDetail("ALLERGY", allergy.getFood().getFoodId(),
                                item.getCustomFoodName() + " matches a food listed as an allergy."));
                    }
                }
                continue;
            }
            Long foodId = item.getFood().getFoodId();
            if (!reported.add(foodId)) {
                continue;
            }
            if (prefs.allergies().contains(foodId)) {
                violations.add(new MealPlanConstraintDetail(PreferenceType.ALLERGY.name(), foodId,
                        item.getFood().getFoodName() + " is listed as one of your allergies."));
            }
        }
        NutritionGoal goal = findGoal(userId);
        if (goal != null && goal.getEnergyTarget() != null) {
            BigDecimal total = mapper.totalOf(items).calories();
            BigDecimal limit = goal.getEnergyTarget()
                    .multiply(BigDecimal.valueOf(100 + CALORIE_TOLERANCE_PERCENT))
                    .divide(BigDecimal.valueOf(100));
            if (total.compareTo(limit) > 0) {
                BigDecimal over = total.subtract(goal.getEnergyTarget()).setScale(0, java.math.RoundingMode.HALF_UP);
                violations.add(new MealPlanConstraintDetail("CALORIE_LIMIT", null,
                        "Plan exceeds daily calorie target by " + over.toPlainString() + " kcal (more than "
                                + CALORIE_TOLERANCE_PERCENT + "% over)."));
            }
        }
        if (!violations.isEmpty()) {
            throw new ApiException(ErrorCode.MEAL_PLAN_CONSTRAINT_VIOLATION, violations);
        }
    }

    /** Makes {@code plan} the active plan of {@code date}; other plans of that date become inactive. */
    private void activateForDate(Long userId, MealPlan plan, LocalDate date) {
        for (MealPlan other : planRepository.findByEndUser_EndUserIdAndPlanDateAndStatus(
                userId, date, Status.ACTIVE.name())) {
            if (!other.getPlanId().equals(plan.getPlanId())) {
                other.setStatus(Status.INACTIVE.name());
                planRepository.save(other);
            }
        }
        plan.setStatus(Status.ACTIVE.name());
    }

    /** After the active plan of a date was removed or moved, the newest remaining plan becomes active. */
    private void promoteLatest(Long userId, LocalDate date, Long excludedPlanId) {
        planRepository.findByEndUser_EndUserIdAndPlanDateBetweenOrderByPlanDateDescPlanIdDesc(userId, date, date)
                .stream()
                .filter(p -> !p.getPlanId().equals(excludedPlanId))
                .findFirst()
                .ifPresent(p -> {
                    p.setStatus(Status.ACTIVE.name());
                    planRepository.save(p);
                });
    }

    /**
     * Unchecked records of these planned meals are deleted with them, so they do not stay
     * behind in the food diary. Checked (eaten) records are kept but unlinked.
     */
    private void deletePlannedMeals(List<PlannedMeal> meals) {
        if (meals.isEmpty()) {
            return;
        }
        recordRepository.deleteUncheckedRecordsOfPlannedMeals(meals);
        recordRepository.unlinkPlannedMeals(meals);
        plannedMealRepository.deleteAll(meals);
        plannedMealRepository.flush();
    }

    private MealPlan findOwnedPlan(Long userId, Long planId) {
        return planRepository.findByPlanIdAndEndUser_EndUserId(planId, userId)
                .orElseThrow(() -> new ApiException(ErrorCode.MEAL_PLAN_NOT_FOUND));
    }

    private PlannedMeal findMealOfPlan(Long userId, Long planId, Long mealId) {
        PlannedMeal meal = plannedMealRepository.findByPlanItemIdAndMealPlan_EndUser_EndUserId(mealId, userId)
                .orElseThrow(() -> new ApiException(ErrorCode.PLANNED_MEAL_NOT_FOUND));
        if (!meal.getMealPlan().getPlanId().equals(planId)) {
            throw new ApiException(ErrorCode.PLANNED_MEAL_NOT_FOUND);
        }
        return meal;
    }

    private Food findActiveFood(Long foodId, String field) {
        return foodRepository.findByFoodIdAndIsActiveTrue(foodId)
                .orElseThrow(() -> new ApiException(ErrorCode.FOOD_NOT_FOUND, List.of(
                        new ValidationErrorDetail(field, "Food " + foodId + " was not found."))));
    }

    private NutritionGoal findGoal(Long userId) {
        return goalRepository.findFirstByEndUser_EndUserIdAndIsActiveTrueOrderByGoalIdDesc(userId).orElse(null);
    }

    private Preferences loadPreferences(Long userId) {
        Set<Long> allergies = new HashSet<>();
        Set<Long> disliked = new HashSet<>();
        Set<Long> preferred = new HashSet<>();
        for (FoodPreference p : preferenceRepository.findByEndUser_EndUserId(userId)) {
            Long foodId = p.getFood().getFoodId();
            switch (PreferenceType.valueOf(p.getType())) {
                case ALLERGY -> allergies.add(foodId);
                case DISLIKED_FOOD -> disliked.add(foodId);
                case PREFERRED_FOOD -> preferred.add(foodId);
            }
        }
        return new Preferences(allergies, disliked, preferred);
    }

    /**
     * "Recommended plan", then "Recommended plan 2", "Recommended plan 3"... so names stay distinct.
     * Uses the highest number in use (not the count), so deleting a plan never gives a duplicate name.
     */
    private String defaultName(Long userId, CreationType type) {
        String base = type == CreationType.RECOMMENDED ? "Recommended plan" : "Manual Plan";
        java.util.regex.Pattern numbered = java.util.regex.Pattern.compile(
                java.util.regex.Pattern.quote(base) + "(?: (\\d{1,9}))?",
                java.util.regex.Pattern.CASE_INSENSITIVE);
        int highest = 0;
        for (String name : planRepository.findNamesStartingWith(userId, base)) {
            java.util.regex.Matcher m = numbered.matcher(name == null ? "" : name.trim());
            if (m.matches()) {
                highest = Math.max(highest, m.group(1) == null ? 1 : Integer.parseInt(m.group(1)));
            }
        }
        return highest == 0 ? base : base + " " + (highest + 1);
    }

    /**
     * Varies the recommendation between calls (so "generate again" gives other foods) while
     * still mixing in the date when one is given.
     */
    private static long recommendationSeed(LocalDate date) {
        long dayPart = date != null ? date.toEpochDay() : 0L;
        return dayPart * 31 + java.util.concurrent.ThreadLocalRandom.current().nextLong();
    }

    private record Preferences(Set<Long> allergies, Set<Long> disliked, Set<Long> preferred) {
        Set<Long> excluded() {
            Set<Long> all = new HashSet<>(allergies);
            all.addAll(disliked);
            return all;
        }
    }
}
