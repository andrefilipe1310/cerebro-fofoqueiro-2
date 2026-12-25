// @path backend/src/main/java/com/fofoqueiro/shared/config/OrgTransactionConfig.java
// @owner backend/shared
// @responsibility Informa ao PostgreSQL a organização da requisição, em toda transação, para o RLS filtrar as linhas
// @see docs/MULTI_TENANCY.md#rls-exemplo
package com.fofoqueiro.shared.config;

import com.fofoqueiro.shared.security.OrgContext;
import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.orm.jpa.EntityManagerHolder;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.UUID;

@Configuration
public class OrgTransactionConfig {

    @Bean
    public PlatformTransactionManager transactionManager(EntityManagerFactory factory) {
        return new OrgTransactionManager(factory);
    }

    /** Sem organização no contexto (tarefas agendadas, eventos, login) o RLS não filtra. */
    static class OrgTransactionManager extends JpaTransactionManager {

        OrgTransactionManager(EntityManagerFactory factory) {
            super(factory);
        }

        @Override
        protected void doBegin(Object transaction, TransactionDefinition definition) {
            super.doBegin(transaction, definition);
            UUID orgId = OrgContext.get();
            if (orgId == null) return;

            EntityManager em = ((EntityManagerHolder) TransactionSynchronizationManager
                    .getResource(obtainEntityManagerFactory())).getEntityManager();
            try {
                em.createNativeQuery("SELECT set_config('app.current_org_id', :org, true)")
                        .setParameter("org", orgId.toString())
                        .getSingleResult();
            } catch (RuntimeException e) {
                em.getTransaction().rollback();
                doCleanupAfterCompletion(transaction);
                throw e;
            }
        }
    }
}
