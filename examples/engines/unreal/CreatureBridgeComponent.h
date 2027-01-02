// Unreal 5: add to an actor, set the three values, and bind OnShown and OnSaid.
// In your module's Build.cs add "HTTP" and "Json" to PrivateDependencyModuleNames.
#pragma once

#include "Components/ActorComponent.h"
#include "CoreMinimal.h"
#include "CreatureBridgeComponent.generated.h"

DECLARE_DYNAMIC_MULTICAST_DELEGATE_ThreeParams(FCreatureShown, const FString&, CharacterId, const FString&, Name, const FString&, Place);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_TwoParams(FCreatureSaid, const FString&, CharacterId, const FString&, Text);

UCLASS(ClassGroup = (Creature), meta = (BlueprintSpawnableComponent))
class UCreatureBridgeComponent : public UActorComponent
{
    GENERATED_BODY()

public:
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FString BridgeUrl = TEXT("http://127.0.0.1:8095");
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FString World = TEXT("unreal");
    UPROPERTY(EditAnywhere, BlueprintReadWrite) FString Token;

    UPROPERTY(BlueprintAssignable) FCreatureShown OnShown;
    UPROPERTY(BlueprintAssignable) FCreatureSaid OnSaid;

protected:
    virtual void BeginPlay() override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;

private:
    void Poll();
    void Handle(const FString& Body);

    FTimerHandle Timer;
    bool bWaiting = false;
};
